import DatasetRun from '../models/DatasetRun.js';
import Feature from '../models/Feature.js';
import { AppError } from '../middleware/errorHandler.js';
import { resolveDataset } from '../utils/datasetResolver.js';
import {
  buildGraphForDataset,
  findPaths,
  getConnectedComponents,
  getGraphStatistics,
  getSubgraph,
} from '../services/graphBuilder.service.js';
import { calculateAllFeatures } from '../services/featureEngine.service.js';

export async function runFeatureExtraction(req, res, next) {
  try {
    const dataset = await resolveDataset(req.body?.datasetId || req.query?.datasetId);

    const result = await calculateAllFeatures(dataset._id, req.body || {});
    await DatasetRun.updateOne(
      { _id: dataset._id },
      {
        $set: {
          analysisStatus: 'FEATURES_EXTRACTED',
          lastAnalyzedAt: new Date(),
        },
      }
    );

    return res.status(200).json({
      success: true,
      message: `Extracted graph and behavioral features for ${result.featureCount} accounts.`,
      data: {
        datasetId: dataset._id,
        featureCount: result.featureCount,
        analysisStatus: 'FEATURES_EXTRACTED',
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function listFeatures(req, res, next) {
  try {
    const dataset = await resolveDataset(req.query.datasetId);
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 25));
    const skip = (page - 1) * limit;

    const filter = { datasetId: dataset._id };
    if (req.query.bank) filter.bank = req.query.bank;
    if (req.query.accountType) filter.accountType = req.query.accountType;
    if (req.query.search) {
      filter.accountId = {
        $regex: String(req.query.search).trim(),
        $options: 'i',
      };
    }
    if (req.query.minDegree) {
      filter['graphFeatures.totalDegree'] = { $gte: Number(req.query.minDegree) };
    }

    const sortMap = {
      accountId: 'accountId',
      totalDegree: 'graphFeatures.totalDegree',
      totalIncomingAmount: 'financialFeatures.totalIncomingAmount',
      totalOutgoingAmount: 'financialFeatures.totalOutgoingAmount',
      passThroughRatio: 'financialFeatures.passThroughRatio',
      estimatedMedianDwellHours: 'timingFeatures.estimatedMedianDwellHours',
      crossBankRatio: 'networkFeatures.crossBankTransactionRatio',
      shortWindowTxnsCount: 'timingFeatures.shortWindowTxnsCount',
    };

    const sortField = sortMap[req.query.sortBy] || 'graphFeatures.totalDegree';
    const sortDir = req.query.sortDir === 'asc' ? 1 : -1;

    const [total, items] = await Promise.all([
      Feature.countDocuments(filter),
      Feature.find(filter)
        .sort({ [sortField]: sortDir, accountId: 1 })
        .skip(skip)
        .limit(limit)
        .select('-__v')
        .lean(),
    ]);

    return res.status(200).json({
      success: true,
      datasetId: dataset._id,
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      data: items,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getNetworkGraph(req, res, next) {
  try {
    const dataset = await resolveDataset(req.query.datasetId);
    const limit = Math.min(250, Math.max(15, Number(req.query.limit) || 100));
    const hops = Math.min(2, Math.max(1, Number(req.query.hops) || 1));
    const minTransactions = Math.max(1, Number(req.query.minTransactions) || 1);
    const bankFilter = req.query.bank || null;
    const accountTypeFilter = req.query.accountType || null;
    const focusAccountId = req.query.focusAccountId
      ? String(req.query.focusAccountId).trim().toUpperCase()
      : null;
    const search = req.query.search
      ? String(req.query.search).trim().toUpperCase()
      : null;

    const graph = await buildGraphForDataset(dataset._id);
    const statistics = getGraphStatistics(graph);
    const { components } = getConnectedComponents(graph);

    let seedIds = [];
    if (focusAccountId) {
      if (!graph.nodesById.has(focusAccountId)) {
        return next(
          new AppError(`Focus account ${focusAccountId} not found in dataset.`, 404)
        );
      }
      seedIds = [focusAccountId];
    } else if (search) {
      seedIds = Array.from(graph.nodesById.keys())
        .filter((id) => id.includes(search))
        .slice(0, 5);
    }

    const subgraph = getSubgraph(graph, seedIds, {
      hops: seedIds.length > 0 ? hops : 0,
      maxNodes: limit,
      aggregateEdges: true,
      bankFilter,
      accountTypeFilter,
      minTransactions,
    });

    const nodeIds = subgraph.nodes.map((n) => n.accountId);
    const featureDocs = await Feature.find({
      datasetId: dataset._id,
      accountId: { $in: nodeIds },
    })
      .select('-__v -_id')
      .lean();
    const featureMap = new Map(featureDocs.map((f) => [f.accountId, f]));

    const enrichedNodes = subgraph.nodes.map((node) => ({
      ...node,
      features: featureMap.get(node.accountId) || null,
    }));

    return res.status(200).json({
      success: true,
      datasetId: dataset._id,
      statistics,
      componentsSummary: components.slice(0, 12),
      featuresExtracted: featureDocs.length > 0,
      data: {
        nodes: enrichedNodes,
        edges: subgraph.edges,
        rawTransactionsCount: subgraph.rawTransactionsCount,
        isAggregated: subgraph.isAggregated,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function queryTimeRespectingPaths(req, res, next) {
  try {
    const dataset = await resolveDataset(req.query.datasetId);
    const fromAccount = String(req.query.fromAccount || '').trim().toUpperCase();
    const toAccount = String(req.query.toAccount || '').trim().toUpperCase();

    if (!fromAccount || !toAccount) {
      return next(
        new AppError('Both fromAccount and toAccount query parameters are required.', 400)
      );
    }

    const maxDepth = Math.min(6, Math.max(1, Number(req.query.maxDepth) || 5));
    const maxGapHours = Math.min(72, Math.max(1, Number(req.query.maxGapHours) || 12));
    const timeRespecting = req.query.timeRespecting !== 'false';

    const graph = await buildGraphForDataset(dataset._id);
    const paths = findPaths(graph, fromAccount, toAccount, {
      maxDepth,
      maxPaths: 20,
      timeRespecting,
      maxGapMs: maxGapHours * 60 * 60 * 1000,
    });

    return res.status(200).json({
      success: true,
      datasetId: dataset._id,
      fromAccount,
      toAccount,
      count: paths.length,
      data: paths,
    });
  } catch (err) {
    return next(err);
  }
}
