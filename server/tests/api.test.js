import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import Account from '../src/models/Account.js';
import DatasetRun from '../src/models/DatasetRun.js';
import Label from '../src/models/Label.js';
import Transaction from '../src/models/Transaction.js';

const TEST_MONGO_URI =
  process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/netragraph_phase1_test';

describe('Phase 1 — Express & MongoDB Dataset APIs', () => {
  let createdDatasetId = null;

  beforeAll(async () => {
    await connectDB(TEST_MONGO_URI);
    await Promise.all([
      Account.deleteMany({}),
      Transaction.deleteMany({}),
      Label.deleteMany({}),
      DatasetRun.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      await Promise.all([
        Account.deleteMany({}),
        Transaction.deleteMany({}),
        Label.deleteMany({}),
        DatasetRun.deleteMany({}),
      ]);
      await disconnectDB();
    }
  });

  it('GET /api/health confirms Express and MongoDB connection', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.service).toBe('NetraGraph API');
    expect(res.body.status).toBe('ok');
    expect(res.body.database.readyState).toBe(1);
    expect(res.body.database.status).toBe('connected');
    expect(res.body.disclaimer).toContain('SYNTHETIC DATA ONLY');
  });

  it('POST /api/datasets/generate rejects invalid config with 400', async () => {
    const res = await request(app).post('/api/datasets/generate').send({
      accountCount: 10,
      transactionCount: 5,
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.message).toContain('validation');
  });

  it('POST /api/datasets/generate persists Accounts, Transactions, and Labels to MongoDB', async () => {
    const res = await request(app).post('/api/datasets/generate').send({
      name: 'API Integration Sim',
      seed: 'api-test-seed-1',
      accountCount: 150,
      transactionCount: 800,
      simulationDays: 30,
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    createdDatasetId = res.body.data._id;
    expect(createdDatasetId).toBeTruthy();
    expect(res.body.data.counts.accounts).toBe(150);
    expect(res.body.data.counts.transactions).toBe(800);
    expect(res.body.data.counts.banks).toBe(5);

    const [accCount, txnCount, lblCount] = await Promise.all([
      Account.countDocuments({ datasetId: createdDatasetId }),
      Transaction.countDocuments({ datasetId: createdDatasetId }),
      Label.countDocuments({ datasetId: createdDatasetId }),
    ]);

    expect(accCount).toBe(150);
    expect(txnCount).toBe(800);
    expect(lblCount).toBe(150);

    // Verify all persisted transaction references match persisted accounts
    const accounts = await Account.find({ datasetId: createdDatasetId }).lean();
    const accountSet = new Set(accounts.map((a) => a.accountId));
    const txns = await Transaction.find({ datasetId: createdDatasetId }).lean();

    for (const txn of txns) {
      expect(accountSet.has(txn.fromAccount)).toBe(true);
      expect(accountSet.has(txn.toAccount)).toBe(true);
      expect(txn.amount).toBeGreaterThan(0);
    }
  });

  it('GET /api/datasets and GET /api/datasets/:id return stored dataset details', async () => {
    const listRes = await request(app).get('/api/datasets');
    expect(listRes.status).toBe(200);
    expect(listRes.body.count).toBeGreaterThanOrEqual(1);

    const detailRes = await request(app).get(`/api/datasets/${createdDatasetId}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data._id).toBe(createdDatasetId);
    expect(detailRes.body.data.sampleAccounts.length).toBeGreaterThan(0);
    expect(detailRes.body.data.sampleTransactions.length).toBeGreaterThan(0);

    const missingRes = await request(app).get('/api/datasets/000000000000000000000000');
    expect(missingRes.status).toBe(404);
  });

  it('POST /api/datasets/:id/append adds new accounts, transactions, custom records, and suspicious rings to the same dataset', async () => {
    const emptyErr = await request(app)
      .post(`/api/datasets/${createdDatasetId}/append`)
      .send({ addAccounts: 0, addTransactions: 0 });
    expect(emptyErr.status).toBe(400);

    const invalidRefErr = await request(app)
      .post(`/api/datasets/${createdDatasetId}/append`)
      .send({
        customTransaction: {
          fromAccount: 'ACC99999',
          toAccount: 'ACC00001',
          amount: 500,
          channel: 'WIRE',
        },
      });
    expect(invalidRefErr.status).toBe(400);

    const appendRes = await request(app)
      .post(`/api/datasets/${createdDatasetId}/append`)
      .send({
        addAccounts: 10,
        addTransactions: 25,
        addSuspiciousPattern: 'CIRCULAR_FLOW',
        customAccount: { bank: 'Bank Beta', accountType: 'Merchant' },
        customTransaction: {
          fromAccount: 'ACC00001',
          toAccount: 'ACC00002',
          amount: 4500,
          channel: 'WIRE',
        },
      });

    expect(appendRes.status).toBe(200);
    expect(appendRes.body.success).toBe(true);
    // 150 + 10 bulk + 4 circular ring + 1 custom merchant = 165 accounts
    expect(appendRes.body.added.accountsAdded).toBe(15);
    // 800 + 25 bulk + 4 circular ring + 1 custom txn = 830 transactions
    expect(appendRes.body.added.transactionsAdded).toBe(30);
    expect(appendRes.body.data._id).toBe(createdDatasetId);
    expect(appendRes.body.data.counts.accounts).toBe(165);
    expect(appendRes.body.data.counts.transactions).toBe(830);
    expect(appendRes.body.data.analysisStatus).toBe('NOT_RUN');

    const [accCount, txnCount, lblCount] = await Promise.all([
      Account.countDocuments({ datasetId: createdDatasetId }),
      Transaction.countDocuments({ datasetId: createdDatasetId }),
      Label.countDocuments({ datasetId: createdDatasetId }),
    ]);

    expect(accCount).toBe(165);
    expect(txnCount).toBe(830);
    expect(lblCount).toBe(165);
  });

  it('DELETE /api/datasets/:id removes dataset run and cascades all related records', async () => {
    const delRes = await request(app).delete(`/api/datasets/${createdDatasetId}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.success).toBe(true);

    const [runCount, accCount, txnCount, lblCount] = await Promise.all([
      DatasetRun.countDocuments({ _id: createdDatasetId }),
      Account.countDocuments({ datasetId: createdDatasetId }),
      Transaction.countDocuments({ datasetId: createdDatasetId }),
      Label.countDocuments({ datasetId: createdDatasetId }),
    ]);

    expect(runCount).toBe(0);
    expect(accCount).toBe(0);
    expect(txnCount).toBe(0);
    expect(lblCount).toBe(0);
  });
});
