import { describe, expect, it } from 'vitest';
import { BANKS, PATTERN_TYPES, VISIBLE_ACCOUNT_TYPES } from '../src/config/constants.js';
import {
  generateSyntheticDataset,
  validateGeneratedDataset,
} from '../src/services/dataGenerator.service.js';

describe('Phase 1 — Synthetic Data Generator', () => {
  it('generates target default dataset dimensions across 5 fictional banks', () => {
    const dataset = generateSyntheticDataset();

    expect(dataset.accounts.length).toBe(800);
    expect(dataset.transactions.length).toBe(10000);
    expect(dataset.labels.length).toBe(800);
    expect(dataset.counts.banks).toBe(5);
    expect(dataset.counts.suspiciousNetworks).toBeGreaterThanOrEqual(5);
    expect(dataset.counts.suspiciousNetworks).toBeLessThanOrEqual(8);
    expect(dataset.counts.suspiciousAccounts).toBeGreaterThanOrEqual(30);
    expect(dataset.counts.suspiciousAccounts).toBeLessThanOrEqual(60);
    expect(dataset.counts.legitimateHubs).toBeGreaterThanOrEqual(8);
    expect(dataset.counts.legitimateHubs).toBeLessThanOrEqual(12);

    for (const bank of BANKS) {
      expect(dataset.bankBreakdown[bank]).toBeGreaterThan(0);
    }
  });

  it('produces identical datasets for the same seed and different datasets for different seeds', () => {
    const runA = generateSyntheticDataset({
      seed: 'repro-seed-101',
      accountCount: 250,
      transactionCount: 1500,
    });
    const runB = generateSyntheticDataset({
      seed: 'repro-seed-101',
      accountCount: 250,
      transactionCount: 1500,
    });
    const runC = generateSyntheticDataset({
      seed: 'repro-seed-202',
      accountCount: 250,
      transactionCount: 1500,
    });

    expect(runA.accounts).toEqual(runB.accounts);
    expect(runA.transactions).toEqual(runB.transactions);
    expect(runA.labels).toEqual(runB.labels);
    expect(runA.transactions).not.toEqual(runC.transactions);
  });

  it('isolates ground-truth labels from Account and Transaction objects', () => {
    const dataset = generateSyntheticDataset({
      seed: 'isolation-check',
      accountCount: 200,
      transactionCount: 1000,
    });

    for (const acc of dataset.accounts) {
      expect(VISIBLE_ACCOUNT_TYPES).toContain(acc.accountType);
      expect(acc).not.toHaveProperty('isSuspicious');
      expect(acc).not.toHaveProperty('patternId');
      expect(acc).not.toHaveProperty('patternType');
    }

    for (const txn of dataset.transactions) {
      expect(txn).not.toHaveProperty('isSuspicious');
      expect(txn).not.toHaveProperty('patternId');
      expect(txn).not.toHaveProperty('_patternId');
    }
  });

  it('validates unique IDs, valid references, positive amounts, and simulation window bounds', () => {
    const dataset = generateSyntheticDataset({
      seed: 'validation-check',
      accountCount: 300,
      transactionCount: 2000,
      simulationDays: 30,
    });

    expect(() =>
      validateGeneratedDataset({
        accounts: dataset.accounts,
        transactions: dataset.transactions,
        labels: dataset.labels,
        simulationStartDate: dataset.config.simulationStartDate,
        simulationEndDate: dataset.config.simulationEndDate,
      })
    ).not.toThrow();

    const txnIds = new Set(dataset.transactions.map((t) => t.transactionId));
    expect(txnIds.size).toBe(dataset.transactions.length);

    const accountIds = new Set(dataset.accounts.map((a) => a.accountId));
    for (const txn of dataset.transactions) {
      expect(accountIds.has(txn.fromAccount)).toBe(true);
      expect(accountIds.has(txn.toAccount)).toBe(true);
      expect(txn.amount).toBeGreaterThan(0);
    }
  });

  it('plants all 6 suspicious pattern categories and all 5 hard legitimate benchmarks', () => {
    const dataset = generateSyntheticDataset({
      seed: 'patterns-check',
      accountCount: 600,
      transactionCount: 6000,
    });

    const plantedTypes = new Set(
      dataset.labels.filter((l) => l.isSuspicious).map((l) => l.patternType)
    );
    for (const pat of PATTERN_TYPES.filter((p) => p !== 'NONE')) {
      expect(plantedTypes.has(pat)).toBe(true);
    }

    const hardTypes = new Set(
      dataset.labels
        .filter((l) => !l.isSuspicious && l.hardLegitimateType !== 'NONE')
        .map((l) => l.hardLegitimateType)
    );
    expect(hardTypes.has('SLOW_MERCHANT')).toBe(true);
    expect(hardTypes.has('SCHEDULED_PAYROLL')).toBe(true);
    expect(hardTypes.has('CONCENTRATED_GATEWAY')).toBe(true);
    expect(hardTypes.has('FRIENDS_FAMILY_CYCLE')).toBe(true);
    expect(hardTypes.has('SEASONAL_MERCHANT')).toBe(true);
  });

  it('throws validation errors for duplicate transaction IDs or invalid account references', () => {
    const dataset = generateSyntheticDataset({
      seed: 'negative-validation',
      accountCount: 150,
      transactionCount: 600,
    });

    const badTxns = [
      ...dataset.transactions,
      {
        ...dataset.transactions[0],
        // duplicate transactionId
      },
    ];

    expect(() =>
      validateGeneratedDataset({
        accounts: dataset.accounts,
        transactions: badTxns,
        labels: dataset.labels,
        simulationStartDate: dataset.config.simulationStartDate,
        simulationEndDate: dataset.config.simulationEndDate,
      })
    ).toThrow(/Duplicate transactionId/);

    const badRefTxns = [
      {
        ...dataset.transactions[0],
        fromAccount: 'ACC99999',
      },
      ...dataset.transactions.slice(1),
    ];

    expect(() =>
      validateGeneratedDataset({
        accounts: dataset.accounts,
        transactions: badRefTxns,
        labels: dataset.labels,
        simulationStartDate: dataset.config.simulationStartDate,
        simulationEndDate: dataset.config.simulationEndDate,
      })
    ).toThrow(/invalid fromAccount/);
  });
});
