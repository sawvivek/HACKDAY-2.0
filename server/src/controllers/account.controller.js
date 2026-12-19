import Account from '../models/Account.js';
import Feature from '../models/Feature.js';
import Transaction from '../models/Transaction.js';
import { AppError } from '../middleware/errorHandler.js';
import { resolveDataset } from '../utils/datasetResolver.js';
import {
  buildGraph,
  findPaths,
  getIncomingNeighbours,
  getOutgoingNeighbours,
  getSubgraph,
  getUniqueCounterparties,
} from '../services/graphBuilder.service.js';

export async function listAccounts(req, res, next) {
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

    const [total, accounts] = await Promise.all([
      Account.countDocuments(filter),
      Account.find(filter)
        .sort({ accountId: 1 })
        .skip(skip)
        .limit(limit)
        .select('-__v')
        .lean(),
    ]);

    const accountIds = accounts.map((a) => a.accountId);
    const features = await Feature.find({
      datasetId: dataset._id,
      accountId: { $in: accountIds },
    })
      .select('-__v -_id')
      .lean();
    const featureMap = new Map(features.map((f) => [f.accountId, f]));

    const enriched = accounts.map((acc) => ({
      ...acc,
      features: featureMap.get(acc.accountId) || null,
    }));

    return res.status(200).json({
      success: true,
      datasetId: dataset._id,
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      data: enriched,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getAccountDetails(req, res, next) {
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

    const [feature, recentTransactions] = await Promise.all([
      Feature.findOne({ datasetId: dataset._id, accountId }).select('-__v').lean(),
      Transaction.find({
        datasetId: dataset._id,
        $or: [{ fromAccount: accountId }, { toAccount: accountId }],
      })
        .sort({ timestamp: -1 })
        .limit(20)
        .select('-__v')
        .lean(),
    ]);

    return res.status(200).json({
      success: true,
      datasetId: dataset._id,
      data: {
        account,
        features: feature || null,
        recentTransactions,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getAccountTransactions(req, res, next) {
  try {
    const dataset = await resolveDataset(req.query.datasetId);
    const accountId = String(req.params.accountId).trim().toUpperCase();
    const direction = req.query.direction || 'all';
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 25));
    const skip = (page - 1) * limit;

    const accountExists = await Account.exists({
      datasetId: dataset._id,
      accountId,
    });
    if (!accountExists) {
      return next(new AppError(`Account ${accountId} not found in dataset.`, 404));
    }

    const filter = { datasetId: dataset._id };
    if (direction === 'in') {
      filter.toAccount = accountId;
    } else if (direction === 'out') {
      filter.fromAccount = accountId;
    } else {
      filter.$or = [{ fromAccount: accountId }, { toAccount: accountId }];
    }

    const [total, transactions] = await Promise.all([
      Transaction.countDocuments(filter),
      Transaction.find(filter)
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(limit)
        .select('-__v')
        .lean(),
    ]);

    return res.status(200).json({
      success: true,
      datasetId: dataset._id,
      accountId,
      direction,
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      data: transactions,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getAccountNetwork(req, res, next) {
  try {
    const dataset = await resolveDataset(req.query.datasetId);
    const accountId = String(req.params.accountId).trim().toUpperCase();
    const hops = Math.min(2, Math.max(1, Number(req.query.hops) || 1));
    const maxNodes = Math.min(180, Math.max(10, Number(req.query.maxNodes) || 80));

    const targetAccount = await Account.findOne({
      datasetId: dataset._id,
      accountId,
    })
      .select('accountId bank accountType openDate -_id')
      .lean();

    if (!targetAccount) {
      return next(new AppError(`Account ${accountId} not found in dataset.`, 404));
    }

    // Load ego neighborhood transactions efficiently before constructing local graph
    const hop1Txns = await Transaction.find({
      datasetId: dataset._id,
      $or: [{ fromAccount: accountId }, { toAccount: accountId }],
    })
      .select('transactionId timestamp fromAccount toAccount amount channel fromBank toBank -_id')
      .sort({ timestamp: 1 })
      .lean();

    const hop1Ids = new Set([accountId]);
    for (const t of hop1Txns) {
      hop1Ids.add(t.fromAccount);
      hop1Ids.add(t.toAccount);
    }

    let localTxns = hop1Txns;
    const nodeIdsToLoad = new Set(hop1Ids);

    if (hops === 2 && hop1Ids.size <= 120) {
      const hop1List = Array.from(hop1Ids);
      localTxns = await Transaction.find({
        datasetId: dataset._id,
        $or: [
          { fromAccount: { $in: hop1List } },
          { toAccount: { $in: hop1List } },
        ],
      })
        .select('transactionId timestamp fromAccount toAccount amount channel fromBank toBank -_id')
        .sort({ timestamp: 1 })
        .limit(3000)
        .lean();

      for (const t of localTxns) {
        nodeIdsToLoad.add(t.fromAccount);
        nodeIdsToLoad.add(t.toAccount);
      }
    }

    const localAccounts = await Account.find({
      datasetId: dataset._id,
      accountId: { $in: Array.from(nodeIdsToLoad) },
    })
      .select('accountId bank accountType openDate -_id')
      .lean();

    const graph = buildGraph(localAccounts, localTxns);
    const subgraph = getSubgraph(graph, [accountId], {
      hops,
      maxNodes,
      aggregateEdges: true,
    });

    const incomingNeighbours = getIncomingNeighbours(graph, accountId);
    const outgoingNeighbours = getOutgoingNeighbours(graph, accountId);
    const counterparties = getUniqueCounterparties(graph, accountId);
    const cycles = findPaths(graph, accountId, accountId, {
      maxDepth: 4,
      maxPaths: 8,
      timeRespecting: true,
      maxGapMs: 72 * 60 * 60 * 1000,
    });

    const nodeFeatureDocs = await Feature.find({
      datasetId: dataset._id,
      accountId: { $in: subgraph.nodes.map((n) => n.accountId) },
    })
      .select('-__v -_id')
      .lean();
    const featureMap = new Map(nodeFeatureDocs.map((f) => [f.accountId, f]));

    const enrichedNodes = subgraph.nodes.map((n) => ({
      ...n,
      features: featureMap.get(n.accountId) || null,
    }));

    return res.status(200).json({
      success: true,
      datasetId: dataset._id,
      accountId,
      hops,
      data: {
        nodes: enrichedNodes,
        edges: subgraph.edges,
        rawTransactionsCount: subgraph.rawTransactionsCount,
        incomingNeighbours: incomingNeighbours.map((n) => ({
          ...n,
          transactions: n.transactions.slice(0, 10),
        })),
        outgoingNeighbours: outgoingNeighbours.map((n) => ({
          ...n,
          transactions: n.transactions.slice(0, 10),
        })),
        counterpartySummary: {
          incomingCount: counterparties.incomingCount,
          outgoingCount: counterparties.outgoingCount,
          totalUniqueCount: counterparties.totalUniqueCount,
        },
        boundedTimeCycles: cycles,
      },
    });
  } catch (err) {
    return next(err);
  }
}
