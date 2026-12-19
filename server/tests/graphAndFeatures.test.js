import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import Account from '../src/models/Account.js';
import DatasetRun from '../src/models/DatasetRun.js';
import Feature from '../src/models/Feature.js';
import Label from '../src/models/Label.js';
import Transaction from '../src/models/Transaction.js';
import { generateSyntheticDataset } from '../src/services/dataGenerator.service.js';
import {
  computeFeaturesFromGraph,
  estimateDwellTime,
} from '../src/services/featureEngine.service.js';
import {
  buildGraph,
  buildGraphForDataset,
  findPaths,
  getConnectedComponents,
  getGraphStatistics,
  getIncomingNeighbours,
  getOutgoingNeighbours,
  getSubgraph,
  getUniqueCounterparties,
  invalidateGraphCache,
} from '../src/services/graphBuilder.service.js';

const TEST_MONGO_URI =
  process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/netragraph_phase2_test';

describe('Phase 2 — Graph Builder & Feature Engine (Unit)', () => {
  const baseTime = new Date('2026-01-10T10:00:00.000Z').getTime();
  const hr = 60 * 60 * 1000;

  const sampleAccounts = [
    {
      accountId: 'ACC00001',
      bank: 'Bank Alpha',
      accountType: 'Individual',
      openDate: new Date('2025-12-20T00:00:00.000Z'),
    },
    {
      accountId: 'ACC00002',
      bank: 'Bank Beta',
      accountType: 'Individual',
      openDate: new Date('2025-12-25T00:00:00.000Z'),
    },
    {
      accountId: 'ACC00003',
      bank: 'Bank Gamma',
      accountType: 'Individual',
      openDate: new Date('2025-12-28T00:00:00.000Z'),
    },
    {
      accountId: 'ACC00004',
      bank: 'Bank Delta',
      accountType: 'Merchant',
      openDate: new Date('2023-01-01T00:00:00.000Z'),
    },
    {
      accountId: 'ACC00005',
      bank: 'Bank Epsilon',
      accountType: 'Individual',
      openDate: new Date('2024-01-01T00:00:00.000Z'),
    },
  ];

  const sampleTransactions = [
    // Multiple transactions between ACC00001 and ACC00002 (must NOT overwrite)
    {
      transactionId: 'TXN000001',
      timestamp: new Date(baseTime),
      fromAccount: 'ACC00001',
      toAccount: 'ACC00002',
      amount: 5000,
      channel: 'WIRE',
      fromBank: 'Bank Alpha',
      toBank: 'Bank Beta',
    },
    {
      transactionId: 'TXN000002',
      timestamp: new Date(baseTime + 0.25 * hr),
      fromAccount: 'ACC00001',
      toAccount: 'ACC00002',
      amount: 4500,
      channel: 'IMPS',
      fromBank: 'Bank Alpha',
      toBank: 'Bank Beta',
    },
    // Rapid forwarding ACC00002 -> ACC00003 -> ACC00001 (cycle + time-respecting path)
    {
      transactionId: 'TXN000003',
      timestamp: new Date(baseTime + 0.75 * hr),
      fromAccount: 'ACC00002',
      toAccount: 'ACC00003',
      amount: 9000,
      channel: 'WIRE',
      fromBank: 'Bank Beta',
      toBank: 'Bank Gamma',
    },
    {
      transactionId: 'TXN000004',
      timestamp: new Date(baseTime + 1.5 * hr),
      fromAccount: 'ACC00003',
      toAccount: 'ACC00001',
      amount: 8700,
      channel: 'WIRE',
      fromBank: 'Bank Gamma',
      toBank: 'Bank Alpha',
    },
    // Separate component ACC00005 -> ACC00004 (slow merchant)
    {
      transactionId: 'TXN000005',
      timestamp: new Date(baseTime),
      fromAccount: 'ACC00005',
      toAccount: 'ACC00004',
      amount: 200,
      channel: 'CARD',
      fromBank: 'Bank Epsilon',
      toBank: 'Bank Delta',
    },
  ];

  it('preserves multiple transactions between identical account pairs without overwriting', () => {
    const graph = buildGraph(sampleAccounts, sampleTransactions);
    expect(graph.multiGraph.size).toBe(5);
    expect(graph.aggregatedGraph.size).toBe(4);

    const outFrom1 = getOutgoingNeighbours(graph, 'ACC00001');
    expect(outFrom1).toHaveLength(1);
    expect(outFrom1[0].accountId).toBe('ACC00002');
    expect(outFrom1[0].transactionCount).toBe(2);
    expect(outFrom1[0].totalAmount).toBe(9500);
    expect(outFrom1[0].transactions).toHaveLength(2);

    const inTo2 = getIncomingNeighbours(graph, 'ACC00002');
    expect(inTo2[0].transactionCount).toBe(2);

    const counterparties2 = getUniqueCounterparties(graph, 'ACC00002');
    expect(counterparties2.incomingCount).toBe(1);
    expect(counterparties2.outgoingCount).toBe(1);
    expect(counterparties2.totalUniqueCount).toBe(2);
  });

  it('computes connected components, subgraphs, time-respecting paths, and graph statistics', () => {
    const graph = buildGraph(sampleAccounts, sampleTransactions);

    const { componentCount, components } = getConnectedComponents(graph);
    expect(componentCount).toBe(2);
    expect(components[0].size).toBe(3);
    expect(components[1].size).toBe(2);

    const sub = getSubgraph(graph, ['ACC00002'], { hops: 1, aggregateEdges: true });
    expect(sub.nodes.map((n) => n.accountId).sort()).toEqual([
      'ACC00001',
      'ACC00002',
      'ACC00003',
    ]);
    expect(sub.edges).toHaveLength(3);
    expect(sub.rawTransactionsCount).toBe(4);

    const paths1to3 = findPaths(graph, 'ACC00001', 'ACC00003', {
      maxDepth: 4,
      timeRespecting: true,
    });
    expect(paths1to3.length).toBeGreaterThanOrEqual(1);
    expect(paths1to3[0].accounts).toEqual(['ACC00001', 'ACC00002', 'ACC00003']);
    expect(paths1to3[0].bankCount).toBe(3);

    const cyclesFrom1 = findPaths(graph, 'ACC00001', 'ACC00001', {
      maxDepth: 4,
      timeRespecting: true,
    });
    expect(cyclesFrom1.length).toBeGreaterThanOrEqual(1);
    expect(cyclesFrom1[0].accounts).toEqual([
      'ACC00001',
      'ACC00002',
      'ACC00003',
      'ACC00001',
    ]);

    const stats = getGraphStatistics(graph);
    expect(stats.nodeCount).toBe(5);
    expect(stats.edgeCount).toBe(5);
    expect(stats.aggregatedEdgeCount).toBe(4);
    expect(stats.crossBankEdgeCount).toBe(5);
    expect(stats.crossBankRatio).toBe(1);
  });

  it('estimates FIFO dwell time accurately and returns null when no preceding inflow exists', () => {
    const fast = estimateDwellTime(
      [{ timestampMs: baseTime, amount: 1000 }],
      [{ timestampMs: baseTime + 0.5 * hr, amount: 950 }],
      4
    );
    expect(fast.estimatedMedianDwellHours).toBe(0.5);
    expect(fast.fastForwardingRatio).toBe(1);
    expect(fast.dwellEstimationMethod).toBe('FIFO_PRECEDING_INFLOW_APPROXIMATION');

    const slow = estimateDwellTime(
      [{ timestampMs: baseTime, amount: 1000 }],
      [{ timestampMs: baseTime + 48 * hr, amount: 950 }],
      4
    );
    expect(slow.estimatedMedianDwellHours).toBe(48);
    expect(slow.fastForwardingRatio).toBe(0);

    const noPrecedingInflow = estimateDwellTime(
      [{ timestampMs: baseTime + 5 * hr, amount: 1000 }],
      [{ timestampMs: baseTime, amount: 500 }],
      4
    );
    expect(noPrecedingInflow.estimatedMedianDwellHours).toBeNull();
    expect(noPrecedingInflow.matchedFlowCount).toBe(0);
  });

  it('computes all 5 feature domains without exposing any ground-truth labels', () => {
    const dataset = generateSyntheticDataset({
      seed: 'phase2-feature-check',
      accountCount: 200,
      transactionCount: 1500,
    });
    const graph = buildGraph(dataset.accounts, dataset.transactions);
    const features = computeFeaturesFromGraph(graph, dataset.config);

    expect(features).toHaveLength(200);
    const featureByAcc = new Map(features.map((f) => [f.accountId, f]));

    for (const f of features) {
      expect(f).not.toHaveProperty('isSuspicious');
      expect(f).not.toHaveProperty('patternId');
      expect(f).not.toHaveProperty('patternType');
      expect(f.graphFeatures.totalDegree).toBe(
        f.graphFeatures.inDegree + f.graphFeatures.outDegree
      );
      expect(Number.isFinite(f.financialFeatures.passThroughRatio)).toBe(true);
      expect(Number.isFinite(f.networkFeatures.crossBankTransactionRatio)).toBe(true);
    }

    // Verify behavioral differentiation: SLOW_MERCHANT dwells >> rapid PAT_01 forwarding mule
    const slowMerchantLabel = dataset.labels.find(
      (l) => l.hardLegitimateType === 'SLOW_MERCHANT'
    );
    const pat01Mules = dataset.labels.filter(
      (l) => l.patternId === 'PAT_01' && l.accountRole === 'Mule'
    );
    const slowFeat = featureByAcc.get(slowMerchantLabel.accountId);
    const muleDwells = pat01Mules
      .map((m) => featureByAcc.get(m.accountId)?.timingFeatures.estimatedMedianDwellHours)
      .filter((v) => v !== null);

    expect(slowFeat.timingFeatures.estimatedMedianDwellHours).toBeGreaterThan(10);
    expect(Math.min(...muleDwells)).toBeLessThan(3);
  });
});

describe('Phase 2 — Graph, Feature, Account, Transaction & Export APIs', () => {
  let datasetId = null;
  let sampleAccountId = null;
  let sampleTxnId = null;

  beforeAll(async () => {
    await connectDB(TEST_MONGO_URI);
    await Promise.all([
      Account.deleteMany({}),
      Transaction.deleteMany({}),
      Label.deleteMany({}),
      Feature.deleteMany({}),
      DatasetRun.deleteMany({}),
    ]);

    const genRes = await request(app).post('/api/datasets/generate').send({
      name: 'Phase 2 API Sim',
      seed: 'phase2-api-seed',
      accountCount: 160,
      transactionCount: 900,
      simulationDays: 30,
    });
    datasetId = genRes.body.data._id;

    const oneAcc = await Account.findOne({ datasetId }).sort({ accountId: 1 }).lean();
    const oneTxn = await Transaction.findOne({ datasetId }).sort({ timestamp: 1 }).lean();
    sampleAccountId = oneAcc.accountId;
    sampleTxnId = oneTxn.transactionId;
  });

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      await Promise.all([
        Account.deleteMany({}),
        Transaction.deleteMany({}),
        Label.deleteMany({}),
        Feature.deleteMany({}),
        DatasetRun.deleteMany({}),
      ]);
      await disconnectDB();
    }
  });

  it('POST /api/analysis/features/run calculates and persists features in MongoDB', async () => {
    const res = await request(app)
      .post('/api/analysis/features/run')
      .send({ datasetId });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.featureCount).toBe(160);

    const savedCount = await Feature.countDocuments({ datasetId });
    expect(savedCount).toBe(160);
  });

  it('GET /api/analysis/features & /api/analysis/network return paginated features and Cytoscape graph data', async () => {
    const featRes = await request(app)
      .get('/api/analysis/features')
      .query({ datasetId, page: 1, limit: 15, sortBy: 'totalDegree', sortDir: 'desc' });

    expect(featRes.status).toBe(200);
    expect(featRes.body.data).toHaveLength(15);
    expect(featRes.body.total).toBe(160);

    const netRes = await request(app)
      .get('/api/analysis/network')
      .query({ datasetId, limit: 50 });

    expect(netRes.status).toBe(200);
    expect(netRes.body.featuresExtracted).toBe(true);
    expect(netRes.body.statistics.nodeCount).toBe(160);
    expect(netRes.body.statistics.edgeCount).toBe(900);
    expect(netRes.body.data.nodes.length).toBeLessThanOrEqual(50);
    expect(netRes.body.data.edges.length).toBeGreaterThan(0);
  });

  it('GET /api/accounts & /api/transactions endpoints return paginated, valid records', async () => {
    const listAcc = await request(app)
      .get('/api/accounts')
      .query({ datasetId, page: 1, limit: 10 });
    expect(listAcc.status).toBe(200);
    expect(listAcc.body.data).toHaveLength(10);
    expect(listAcc.body.data[0].features).toBeTruthy();

    const detailAcc = await request(app)
      .get(`/api/accounts/${sampleAccountId}`)
      .query({ datasetId });
    expect(detailAcc.status).toBe(200);
    expect(detailAcc.body.data.account.accountId).toBe(sampleAccountId);
    expect(detailAcc.body.data.features).toBeTruthy();

    const netAcc = await request(app)
      .get(`/api/accounts/${sampleAccountId}/network`)
      .query({ datasetId, hops: 1 });
    expect(netAcc.status).toBe(200);
    expect(netAcc.body.data.nodes.length).toBeGreaterThanOrEqual(1);

    const txnsAcc = await request(app)
      .get(`/api/accounts/${sampleAccountId}/transactions`)
      .query({ datasetId, page: 1, limit: 10 });
    expect(txnsAcc.status).toBe(200);

    const txnsList = await request(app)
      .get('/api/transactions')
      .query({ datasetId, page: 1, limit: 12 });
    expect(txnsList.status).toBe(200);
    expect(txnsList.body.data).toHaveLength(12);

    const txnDetail = await request(app)
      .get(`/api/transactions/${sampleTxnId}`)
      .query({ datasetId });
    expect(txnDetail.status).toBe(200);
    expect(txnDetail.body.data.transactionId).toBe(sampleTxnId);
  });

  it('GET /api/export/features, /accounts, and /transactions return downloadable CSVs', async () => {
    const featCsv = await request(app).get('/api/export/features').query({ datasetId });
    expect(featCsv.status).toBe(200);
    expect(featCsv.headers['content-type']).toContain('text/csv');
    expect(featCsv.text).toContain('accountId,bank,accountType');
    expect(featCsv.text).toContain('estimatedMedianDwellHours');

    const acctCsv = await request(app).get('/api/export/accounts').query({ datasetId });
    expect(acctCsv.status).toBe(200);
    expect(acctCsv.text).toContain('accountId,bank,accountType,openDate');

    const txnCsv = await request(app).get('/api/export/transactions').query({ datasetId });
    expect(txnCsv.status).toBe(200);
    expect(txnCsv.text).toContain('transactionId,timestamp,fromAccount,toAccount');
  });

  it('caches built graph in memory by datasetId and supports explicit invalidation', async () => {
    invalidateGraphCache(datasetId);
    const firstGraph = await buildGraphForDataset(datasetId);
    const secondGraph = await buildGraphForDataset(datasetId);
    expect(secondGraph).toBe(firstGraph);

    invalidateGraphCache(datasetId);
    const rebuiltGraph = await buildGraphForDataset(datasetId);
    expect(rebuiltGraph).not.toBe(firstGraph);
  });
});
