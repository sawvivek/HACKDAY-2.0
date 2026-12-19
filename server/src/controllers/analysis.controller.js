import Account from '../models/Account.js';
import Cluster from '../models/Cluster.js';
import DatasetRun from '../models/DatasetRun.js';
import Evaluation from '../models/Evaluation.js';
import Feature from '../models/Feature.js';
import Prediction from '../models/Prediction.js';
import Transaction from '../models/Transaction.js';
import { AppError } from '../middleware/errorHandler.js';
import { BANKS, VISIBLE_ACCOUNT_TYPES } from '../config/constants.js';
import { resolveDataset } from '../utils/datasetResolver.js';
import {
  buildGraphForDataset,
  findPaths,
  getConnectedComponents,
  getGraphStatistics,
  getIncomingNeighbours,
  getOutgoingNeighbours,
  getSubgraph,
} from '../services/graphBuilder.service.js';
import { calculateAllFeatures } from '../services/featureEngine.service.js';
import { runFullAnalysisPipeline } from '../services/analysisPipeline.service.js';

export async function runFullAnalysis(req, res, next) {
  try {
    const dataset = await resolveDataset(req.body?.datasetId || req.query?.datasetId);
    const result = await runFullAnalysisPipeline(dataset._id, req.body || {});
    return res.status(200).json({
      success: true,
      message: `Complete analysis finished: ${result.flaggedCount} accounts flagged for review across ${result.clustersCount} clusters.`,
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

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

export async function getDashboardSummary(req, res, next) {
  try {
    const dataset = await resolveDataset(req.query.datasetId);
    const datasetId = dataset._id;

    const [
      riskAgg,
      clustersCount,
      evaluation,
      bankTxnsAgg,
      dailyTimelineAgg,
    ] = await Promise.all([
      Prediction.aggregate([
        { $match: { datasetId } },
        {
          $group: {
            _id: '$riskBand',
            count: { $sum: 1 },
            flagged: { $sum: { $cond: ['$flaggedForReview', 1, 0] } },
          },
        },
      ]),
      Cluster.countDocuments({ datasetId }),
      Evaluation.findOne({ datasetId }).lean(),
      Transaction.aggregate([
        { $match: { datasetId } },
        {
          $group: {
            _id: '$fromBank',
            outgoingCount: { $sum: 1 },
            outgoingVolume: { $sum: '$amount' },
          },
        },
      ]),
      Transaction.aggregate([
        { $match: { datasetId } },
        {
          $group: {
            _id: {
              $dateToString: { format: '%Y-%m-%d', date: '$timestamp' },
            },
            transactions: { $sum: 1 },
            volume: { $sum: '$amount' },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    const riskDistribution = { Low: 0, Medium: 0, High: 0 };
    let accountsFlagged = 0;
    for (const row of riskAgg) {
      if (row._id in riskDistribution) {
        riskDistribution[row._id] = row.count;
      }
      accountsFlagged += row.flagged || 0;
    }

    const bankLookup = new Map(bankTxnsAgg.map((b) => [b._id, b]));
    const transactionsByBank = BANKS.map((bank) => {
      const b = bankLookup.get(bank);
      return {
        bank: bank.replace('Bank ', ''),
        fullBank: bank,
        accounts: dataset.bankBreakdown?.[bank] || 0,
        outgoingTransactions: b?.outgoingCount || 0,
        outgoingVolume: Math.round((b?.outgoingVolume || 0) * 100) / 100,
      };
    });

    const accountTypeDistribution = VISIBLE_ACCOUNT_TYPES.map((type) => ({
      accountType: type,
      count: dataset.accountTypeBreakdown?.[type] || 0,
    }));

    const dailyTimeline = dailyTimelineAgg.map((d) => ({
      date: d._id,
      transactions: d.transactions,
      volume: Math.round(d.volume * 100) / 100,
    }));

    return res.status(200).json({
      success: true,
      datasetId,
      data: {
        dataset: {
          _id: dataset._id,
          name: dataset.name,
          seed: dataset.seed,
          analysisStatus: dataset.analysisStatus,
          lastAnalyzedAt: dataset.lastAnalyzedAt,
          simulationDays: dataset.config.simulationDays,
        },
        kpis: {
          totalAccounts: dataset.counts.accounts,
          totalTransactions: dataset.counts.transactions,
          banksInvolved: dataset.counts.banks,
          accountsFlagged,
          highRiskAccounts: riskDistribution.High,
          mediumRiskAccounts: riskDistribution.Medium,
          lowRiskAccounts: riskDistribution.Low,
          suspiciousClusters: clustersCount,
          precision: evaluation?.proposed?.precision ?? null,
          recall: evaluation?.proposed?.recall ?? null,
          f1Score: evaluation?.proposed?.f1Score ?? null,
          falsePositives: evaluation?.proposed?.falsePositives ?? null,
          ringRecall: evaluation?.proposed?.ringRecall ?? null,
        },
        riskDistribution: [
          { band: 'High', count: riskDistribution.High },
          { band: 'Medium', count: riskDistribution.Medium },
          { band: 'Low', count: riskDistribution.Low },
        ],
        transactionsByBank,
        accountTypeDistribution,
        dailyTimeline,
        baselineComparison: evaluation
          ? [
              {
                method: 'Naive Baseline',
                precision: evaluation.baseline.precision,
                recall: evaluation.baseline.recall,
                f1Score: evaluation.baseline.f1Score,
                falsePositives: evaluation.baseline.falsePositives,
              },
              {
                method: 'Ablation (No Dwell/Legit)',
                precision: evaluation.ablation.precision,
                recall: evaluation.ablation.recall,
                f1Score: evaluation.ablation.f1Score,
                falsePositives: evaluation.ablation.falsePositives,
              },
              {
                method: 'Proposed NetraGraph',
                precision: evaluation.proposed.precision,
                recall: evaluation.proposed.recall,
                f1Score: evaluation.proposed.f1Score,
                falsePositives: evaluation.proposed.falsePositives,
              },
            ]
          : [],
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function listPredictions(req, res, next) {
  try {
    const dataset = await resolveDataset(req.query.datasetId);
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 25));
    const skip = (page - 1) * limit;

    const filter = { datasetId: dataset._id };
    if (req.query.riskBand) filter.riskBand = req.query.riskBand;
    if (req.query.bank) filter.bank = req.query.bank;
    if (req.query.accountType) filter.accountType = req.query.accountType;
    if (req.query.pattern) filter.detectedPatterns = req.query.pattern;
    if (req.query.flaggedOnly === 'true') filter.flaggedForReview = true;
    if (req.query.minScore !== undefined && req.query.minScore !== '') {
      filter.riskScore = { $gte: Number(req.query.minScore) };
    }
    if (req.query.search) {
      filter.accountId = {
        $regex: String(req.query.search).trim(),
        $options: 'i',
      };
    }

    const sortMap = {
      riskScore: 'riskScore',
      accountId: 'accountId',
      bank: 'bank',
      accountType: 'accountType',
      totalIncomingAmount: 'featureSummary.totalIncomingAmount',
      passThroughRatio: 'featureSummary.passThroughRatio',
    };
    const sortField = sortMap[req.query.sortBy] || 'riskScore';
    const sortDir = req.query.sortDir === 'asc' ? 1 : -1;

    const [total, items] = await Promise.all([
      Prediction.countDocuments(filter),
      Prediction.find(filter)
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

export async function listClusters(req, res, next) {
  try {
    const dataset = await resolveDataset(req.query.datasetId);
    const clusters = await Cluster.find({ datasetId: dataset._id })
      .sort({ maxRiskScore: -1, totalAmount: -1 })
      .select('-__v')
      .lean();

    return res.status(200).json({
      success: true,
      datasetId: dataset._id,
      count: clusters.length,
      data: clusters,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getClusterDetails(req, res, next) {
  try {
    const dataset = await resolveDataset(req.query.datasetId);
    const clusterId = String(req.params.clusterId).trim().toUpperCase();

    const cluster = await Cluster.findOne({
      datasetId: dataset._id,
      clusterId,
    })
      .select('-__v')
      .lean();

    if (!cluster) {
      return next(new AppError(`Cluster ${clusterId} not found in dataset.`, 404));
    }

    const graph = await buildGraphForDataset(dataset._id);
    const subgraph = getSubgraph(graph, cluster.accountIds, {
      hops: 0,
      maxNodes: Math.max(50, cluster.accountCount + 10),
      aggregateEdges: true,
    });

    const [memberPreds, timelineTransactions] = await Promise.all([
      Prediction.find({
        datasetId: dataset._id,
        accountId: { $in: cluster.accountIds },
      })
        .select('-__v -_id')
        .lean(),
      Transaction.find({
        datasetId: dataset._id,
        $or: [
          { transactionId: { $in: cluster.supportingTransactionIds } },
          {
            fromAccount: { $in: cluster.accountIds },
            toAccount: { $in: cluster.accountIds },
          },
        ],
      })
        .sort({ timestamp: 1 })
        .limit(150)
        .select('-__v')
        .lean(),
    ]);

    const predMap = new Map(memberPreds.map((p) => [p.accountId, p]));
    const enrichedNodes = subgraph.nodes.map((n) => {
      const pred = predMap.get(n.accountId);
      return {
        ...n,
        riskScore: pred?.riskScore ?? null,
        riskBand: pred?.riskBand ?? null,
        clusterId: pred?.clusterId ?? clusterId,
        detectedPatterns: pred?.detectedPatterns ?? [],
      };
    });

    return res.status(200).json({
      success: true,
      datasetId: dataset._id,
      data: {
        cluster,
        members: memberPreds.sort((a, b) => b.riskScore - a.riskScore),
        subgraph: {
          nodes: enrichedNodes,
          edges: subgraph.edges,
          rawTransactionsCount: subgraph.rawTransactionsCount,
        },
        timelineTransactions,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getDetailedAccountAnalysis(req, res, next) {
  try {
    const dataset = await resolveDataset(req.query.datasetId);
    const accountId = String(req.params.accountId).trim().toUpperCase();

    const account = await Account.findOne({
      datasetId: dataset._id,
      accountId,
    })
      .select('-__v')
      .lean();

    if (!account) {
      return next(new AppError(`Account ${accountId} not found in dataset.`, 404));
    }

    const [feature, prediction, accountTxns] = await Promise.all([
      Feature.findOne({ datasetId: dataset._id, accountId }).select('-__v').lean(),
      Prediction.findOne({ datasetId: dataset._id, accountId })
        .select('-__v')
        .lean(),
      Transaction.find({
        datasetId: dataset._id,
        $or: [{ fromAccount: accountId }, { toAccount: accountId }],
      })
        .sort({ timestamp: -1 })
        .limit(100)
        .select('-__v')
        .lean(),
    ]);

    const graph = await buildGraphForDataset(dataset._id);
    const incomingNeighbours = getIncomingNeighbours(graph, accountId);
    const outgoingNeighbours = getOutgoingNeighbours(graph, accountId);
    const boundedTimeCycles = findPaths(graph, accountId, accountId, {
      maxDepth: 4,
      maxPaths: 8,
      timeRespecting: true,
      maxGapMs: 72 * 60 * 60 * 1000,
    });

    let supportingTransactions = [];
    if (prediction?.supportingTransactionIds?.length > 0) {
      supportingTransactions = await Transaction.find({
        datasetId: dataset._id,
        transactionId: { $in: prediction.supportingTransactionIds.slice(0, 100) },
      })
        .sort({ timestamp: 1 })
        .select('-__v')
        .lean();
    }

    return res.status(200).json({
      success: true,
      datasetId: dataset._id,
      data: {
        account,
        features: feature || null,
        prediction: prediction || null,
        supportingTransactions,
        incomingNeighbours: incomingNeighbours.slice(0, 25).map((n) => ({
          ...n,
          transactions: n.transactions.slice(0, 5),
        })),
        outgoingNeighbours: outgoingNeighbours.slice(0, 25).map((n) => ({
          ...n,
          transactions: n.transactions.slice(0, 5),
        })),
        recentTransactions: accountTxns.slice(0, 50),
        boundedTimeCycles,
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
    const riskBandFilter = req.query.riskBand || null;
    const patternFilter = req.query.pattern || null;
    const clusterIdFilter = req.query.clusterId
      ? String(req.query.clusterId).trim().toUpperCase()
      : null;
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
    let expandHops = hops;

    if (clusterIdFilter) {
      const cluster = await Cluster.findOne({
        datasetId: dataset._id,
        clusterId: clusterIdFilter,
      }).lean();
      if (!cluster) {
        return next(
          new AppError(`Cluster ${clusterIdFilter} not found in dataset.`, 404)
        );
      }
      seedIds = cluster.accountIds;
      expandHops = 0;
    } else if (focusAccountId) {
      if (!graph.nodesById.has(focusAccountId)) {
        return next(
          new AppError(`Focus account ${focusAccountId} not found in dataset.`, 404)
        );
      }
      seedIds = [focusAccountId];
    } else if (riskBandFilter || patternFilter) {
      const predFilter = { datasetId: dataset._id };
      if (riskBandFilter) predFilter.riskBand = riskBandFilter;
      if (patternFilter) predFilter.detectedPatterns = patternFilter;
      if (bankFilter) predFilter.bank = bankFilter;
      if (accountTypeFilter) predFilter.accountType = accountTypeFilter;
      const matchingPreds = await Prediction.find(predFilter)
        .sort({ riskScore: -1 })
        .limit(limit)
        .select('accountId -_id')
        .lean();
      seedIds = matchingPreds.map((p) => p.accountId);
      expandHops = 0;
    } else if (search) {
      seedIds = Array.from(graph.nodesById.keys())
        .filter((id) => id.includes(search))
        .slice(0, 5);
    }

    const subgraph = getSubgraph(graph, seedIds, {
      hops: seedIds.length > 0 ? expandHops : 0,
      maxNodes: limit,
      aggregateEdges: true,
      bankFilter,
      accountTypeFilter,
      minTransactions,
    });

    const nodeIds = subgraph.nodes.map((n) => n.accountId);
    const [featureDocs, predictionDocs] = await Promise.all([
      Feature.find({
        datasetId: dataset._id,
        accountId: { $in: nodeIds },
      })
        .select('-__v -_id')
        .lean(),
      Prediction.find({
        datasetId: dataset._id,
        accountId: { $in: nodeIds },
      })
        .select('accountId riskScore riskBand clusterId detectedPatterns reasonCodes -_id')
        .lean(),
    ]);

    const featureMap = new Map(featureDocs.map((f) => [f.accountId, f]));
    const predMap = new Map(predictionDocs.map((p) => [p.accountId, p]));

    const enrichedNodes = subgraph.nodes.map((node) => {
      const pred = predMap.get(node.accountId);
      return {
        ...node,
        features: featureMap.get(node.accountId) || null,
        riskScore: pred?.riskScore ?? null,
        riskBand: pred?.riskBand ?? null,
        clusterId: pred?.clusterId ?? null,
        detectedPatterns: pred?.detectedPatterns ?? [],
      };
    });

    return res.status(200).json({
      success: true,
      datasetId: dataset._id,
      statistics,
      componentsSummary: components.slice(0, 12),
      featuresExtracted: featureDocs.length > 0,
      analysisCompleted: predictionDocs.length > 0,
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
