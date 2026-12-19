import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import Account from '../src/models/Account.js';
import Cluster from '../src/models/Cluster.js';
import DatasetRun from '../src/models/DatasetRun.js';
import Evaluation from '../src/models/Evaluation.js';
import Feature from '../src/models/Feature.js';
import Label from '../src/models/Label.js';
import Prediction from '../src/models/Prediction.js';
import Transaction from '../src/models/Transaction.js';
import { generateSyntheticDataset } from '../src/services/dataGenerator.service.js';
import { buildGraph } from '../src/services/graphBuilder.service.js';
import { computeFeaturesFromGraph } from '../src/services/featureEngine.service.js';
import { runPatternDetectors } from '../src/services/detectionEngine.service.js';
import { getRiskBand, scoreAccounts } from '../src/services/riskScoring.service.js';
import { buildSuspiciousClusters } from '../src/services/clusterDetection.service.js';
import { evaluateDetections } from '../src/services/evaluation.service.js';

const TEST_MONGO_URI =
  process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/netragraph_phase3_test';

describe('Phase 3 — Pattern Detectors, Risk Scoring, Clustering & Evaluation (Unit)', () => {
  const dataset = generateSyntheticDataset({
    seed: 'phase3-benchmark',
    accountCount: 800,
    transactionCount: 10000,
    simulationDays: 30,
  });
  const graph = buildGraph(dataset.accounts, dataset.transactions);
  const features = computeFeaturesFromGraph(graph, dataset.config);
  const detectionResult = runPatternDetectors(graph, features, dataset.config);
  const predictions = scoreAccounts({ features, detectionResult });
  const clusters = buildSuspiciousClusters({
    graph,
    predictions,
    detectionResult,
  });
  const evaluation = evaluateDetections({
    features,
    predictions,
    detectionResult,
    labels: dataset.labels,
  });

  it('detects all 6 suspicious pattern categories with valid finding schema', () => {
    const types = Object.keys(detectionResult.byPatternType);
    expect(types).toEqual(
      expect.arrayContaining([
        'FAN_IN_FAN_OUT',
        'CIRCULAR_FLOW',
        'LAYERING_CHAIN',
        'STRUCTURING',
        'DORMANT_ACTIVE',
        'CROSS_BANK_HOPPING',
      ])
    );

    for (const patType of types) {
      expect(detectionResult.byPatternType[patType].length).toBeGreaterThan(0);
    }

    for (const finding of detectionResult.findings) {
      expect(finding.accountIds.length).toBeGreaterThan(0);
      expect(finding.supportingTransactionIds.length).toBeGreaterThan(0);
      expect(typeof finding.evidence).toBe('string');
      expect(finding.confidenceIndicator).toBeGreaterThan(0);
      expect(finding.confidenceIndicator).toBeLessThanOrEqual(1);
    }
  });

  it('generates bounded risk scores, valid bands, dynamic reason codes, and avoids blind merchant exemptions', () => {
    const predMap = new Map(predictions.map((p) => [p.accountId, p]));

    for (const p of predictions) {
      expect(p.riskScore).toBeGreaterThanOrEqual(0);
      expect(p.riskScore).toBeLessThanOrEqual(100);
      expect(p.riskBand).toBe(getRiskBand(p.riskScore));
      if (p.riskScore >= 40) {
        expect(p.reasonCodes.length).toBeGreaterThan(0);
      }
    }

    // Shell merchant accounts planted inside suspicious networks must still be flagged
    const suspiciousMerchants = dataset.labels.filter((l) => {
      const acc = dataset.accounts.find((a) => a.accountId === l.accountId);
      return l.isSuspicious && acc?.accountType === 'Merchant';
    });
    expect(suspiciousMerchants.length).toBeGreaterThan(0);
    for (const sm of suspiciousMerchants) {
      expect(predMap.get(sm.accountId).riskScore).toBeGreaterThanOrEqual(40);
    }

    // Configurable weights modify score predictably
    const customScored = scoreAccounts({
      features,
      detectionResult,
      options: {
        weights: { fastPassThrough: 5, fanInFanOut: 5, confirmedPatternParticipation: 5, rapidHubRoleBonus: 0 },
      },
    });
    const customHigh = customScored.filter((p) => p.riskBand === 'High').length;
    const defaultHigh = predictions.filter((p) => p.riskBand === 'High').length;
    expect(customHigh).toBeLessThanOrEqual(defaultHigh);
  });

  it('groups connected elevated accounts into multi-bank clusters with entry/exit identification', () => {
    expect(clusters.length).toBeGreaterThanOrEqual(4);
    for (const c of clusters) {
      expect(c.accountCount).toBeGreaterThanOrEqual(2);
      expect(c.maxRiskScore).toBeGreaterThanOrEqual(40);
      expect(c.detectedPatterns.length).toBeGreaterThan(0);
    }
  });

  it('reduces false positives on hard legitimate hubs and outperforms naive baseline & ablation', () => {
    // Hard legitimate benchmarks should have 0 false positives in proposed model
    for (const bench of evaluation.legitimateHubAnalysis.hardLegitimateBenchmarks) {
      expect(bench.proposedFalsePositives).toBe(0);
    }

    // Proposed method should achieve higher precision and fewer false positives than naive baseline and ablation
    expect(evaluation.proposed.precision).toBeGreaterThan(evaluation.baseline.precision);
    expect(evaluation.proposed.falsePositives).toBeLessThan(
      evaluation.baseline.falsePositives
    );
    expect(evaluation.proposed.falsePositives).toBeLessThanOrEqual(
      evaluation.ablation.falsePositives
    );
    expect(evaluation.proposed.ringRecall).toBeGreaterThanOrEqual(0.85);
    expect(evaluation.proposed.recall).toBeGreaterThanOrEqual(0.8);
    expect(evaluation.thresholdSweep.length).toBe(8);
    expect(evaluation.patternWiseEvaluation.length).toBe(6);
  });
});

describe('Phase 3 — Full Pipeline, Evaluation & Export APIs (Integration)', () => {
  let datasetId = null;
  let flaggedAccountId = null;
  let clusterId = null;

  beforeAll(async () => {
    await connectDB(TEST_MONGO_URI);
    await Promise.all([
      Account.deleteMany({}),
      Transaction.deleteMany({}),
      Label.deleteMany({}),
      Feature.deleteMany({}),
      Prediction.deleteMany({}),
      Cluster.deleteMany({}),
      Evaluation.deleteMany({}),
      DatasetRun.deleteMany({}),
    ]);

    const genRes = await request(app).post('/api/datasets/generate').send({
      name: 'Phase 3 Integration Sim',
      seed: 'phase3-api-seed',
      accountCount: 240,
      transactionCount: 1800,
      simulationDays: 30,
    });
    datasetId = genRes.body.data._id;
  });

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      await Promise.all([
        Account.deleteMany({}),
        Transaction.deleteMany({}),
        Label.deleteMany({}),
        Feature.deleteMany({}),
        Prediction.deleteMany({}),
        Cluster.deleteMany({}),
        Evaluation.deleteMany({}),
        DatasetRun.deleteMany({}),
      ]);
      await disconnectDB();
    }
  });

  it('POST /api/analysis/run executes the entire pipeline and persists Predictions, Clusters, and Evaluation', async () => {
    const res = await request(app)
      .post('/api/analysis/run')
      .send({ datasetId });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.analysisStatus).toBe('COMPLETED');
    expect(res.body.data.accountsAnalyzed).toBe(240);
    expect(res.body.data.flaggedCount).toBeGreaterThan(0);
    expect(res.body.data.clustersCount).toBeGreaterThan(0);

    const [predCount, clusterCount, evalDoc] = await Promise.all([
      Prediction.countDocuments({ datasetId }),
      Cluster.countDocuments({ datasetId }),
      Evaluation.findOne({ datasetId }).lean(),
    ]);
    expect(predCount).toBe(240);
    expect(clusterCount).toBe(res.body.data.clustersCount);
    expect(evalDoc).toBeTruthy();
  });

  it('GET /api/analysis/summary, /predictions, /clusters, and /account/:accountId return persisted analytics', async () => {
    const summaryRes = await request(app)
      .get('/api/analysis/summary')
      .query({ datasetId });
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.data.kpis.totalAccounts).toBe(240);
    expect(summaryRes.body.data.transactionsByBank).toHaveLength(5);
    expect(summaryRes.body.data.baselineComparison).toHaveLength(3);

    const predRes = await request(app)
      .get('/api/analysis/predictions')
      .query({ datasetId, flaggedOnly: 'true', page: 1, limit: 10 });
    expect(predRes.status).toBe(200);
    expect(predRes.body.data.length).toBeGreaterThan(0);
    flaggedAccountId = predRes.body.data[0].accountId;

    const clusterListRes = await request(app)
      .get('/api/analysis/clusters')
      .query({ datasetId });
    expect(clusterListRes.status).toBe(200);
    expect(clusterListRes.body.data.length).toBeGreaterThan(0);
    clusterId = clusterListRes.body.data[0].clusterId;

    const clusterDetailRes = await request(app)
      .get(`/api/analysis/clusters/${clusterId}`)
      .query({ datasetId });
    expect(clusterDetailRes.status).toBe(200);
    expect(clusterDetailRes.body.data.subgraph.nodes.length).toBeGreaterThan(0);

    const acctDetailRes = await request(app)
      .get(`/api/analysis/account/${flaggedAccountId}`)
      .query({ datasetId });
    expect(acctDetailRes.status).toBe(200);
    expect(acctDetailRes.body.data.prediction.accountId).toBe(flaggedAccountId);
    expect(acctDetailRes.body.data.prediction.reasonCodes.length).toBeGreaterThan(0);
  });

  it('GET /api/evaluation/* and /api/export/predictions, /evaluation return computed metrics and CSVs', async () => {
    const [metricsRes, baseRes, ablRes, threshRes, patRes] = await Promise.all([
      request(app).get('/api/evaluation/metrics').query({ datasetId }),
      request(app).get('/api/evaluation/baseline').query({ datasetId }),
      request(app).get('/api/evaluation/ablation').query({ datasetId }),
      request(app).get('/api/evaluation/thresholds').query({ datasetId }),
      request(app).get('/api/evaluation/patterns').query({ datasetId }),
    ]);

    expect(metricsRes.status).toBe(200);
    expect(baseRes.status).toBe(200);
    expect(ablRes.status).toBe(200);
    expect(threshRes.status).toBe(200);
    expect(patRes.status).toBe(200);
    expect(patRes.body.data.patternWiseEvaluation).toHaveLength(6);

    const predCsv = await request(app)
      .get('/api/export/predictions')
      .query({ datasetId });
    expect(predCsv.status).toBe(200);
    expect(predCsv.text).toContain('accountId,bank,accountType,riskScore,riskBand');

    const evalCsv = await request(app)
      .get('/api/export/evaluation')
      .query({ datasetId });
    expect(evalCsv.status).toBe(200);
    expect(evalCsv.text).toContain('Proposed NetraGraph');
  });
});
