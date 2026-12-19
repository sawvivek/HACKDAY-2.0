import mongoose from 'mongoose';
import {
  BANKS,
  CHANNELS,
  DEFAULT_DATASET_CONFIG,
} from '../config/constants.js';
import Account from '../models/Account.js';
import Transaction from '../models/Transaction.js';
import Label from '../models/Label.js';
import Feature from '../models/Feature.js';
import Prediction from '../models/Prediction.js';
import Cluster from '../models/Cluster.js';
import Evaluation from '../models/Evaluation.js';
import DatasetRun from '../models/DatasetRun.js';
import { createSeededRng } from '../utils/seededRandom.js';
import { AppError } from '../middleware/errorHandler.js';
import { invalidateGraphCache } from './graphBuilder.service.js';

const MS_PER_MINUTE = 60 * 1000;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;
const MS_PER_DAY = 24 * MS_PER_HOUR;

function formatAccountId(num, width = 5) {
  return `ACC${String(num).padStart(width, '0')}`;
}

function formatTransactionId(num, width = 6) {
  return `TXN${String(num).padStart(width, '0')}`;
}

function roundAmount(val) {
  return Math.max(0.01, Math.round(val * 100) / 100);
}

function clampTimestamp(tsMs, startMs, endMs) {
  return Math.min(Math.max(tsMs, startMs + MS_PER_MINUTE), endMs - MS_PER_MINUTE);
}

/**
 * Validates generated synthetic data invariants before persistence.
 */
export function validateGeneratedDataset({
  accounts,
  transactions,
  labels,
  simulationStartDate,
  simulationEndDate,
}) {
  const accountMap = new Map();
  for (const acc of accounts) {
    if (accountMap.has(acc.accountId)) {
      throw new Error(`Duplicate accountId generated: ${acc.accountId}`);
    }
    if (!BANKS.includes(acc.bank)) {
      throw new Error(`Invalid bank "${acc.bank}" for account ${acc.accountId}`);
    }
    accountMap.set(acc.accountId, acc);
  }

  if (labels.length !== accounts.length) {
    throw new Error(
      `Label count (${labels.length}) must match account count (${accounts.length}).`
    );
  }

  const labelSet = new Set();
  for (const lbl of labels) {
    if (!accountMap.has(lbl.accountId)) {
      throw new Error(`Label references unknown accountId: ${lbl.accountId}`);
    }
    if (labelSet.has(lbl.accountId)) {
      throw new Error(`Duplicate label for accountId: ${lbl.accountId}`);
    }
    labelSet.add(lbl.accountId);
  }

  const txnIds = new Set();
  const startMs = simulationStartDate.getTime();
  const endMs = simulationEndDate.getTime();

  for (const txn of transactions) {
    if (txnIds.has(txn.transactionId)) {
      throw new Error(`Duplicate transactionId generated: ${txn.transactionId}`);
    }
    txnIds.add(txn.transactionId);

    const fromAcc = accountMap.get(txn.fromAccount);
    const toAcc = accountMap.get(txn.toAccount);

    if (!fromAcc) {
      throw new Error(
        `Transaction ${txn.transactionId} references invalid fromAccount: ${txn.fromAccount}`
      );
    }
    if (!toAcc) {
      throw new Error(
        `Transaction ${txn.transactionId} references invalid toAccount: ${txn.toAccount}`
      );
    }
    if (txn.fromAccount === txn.toAccount) {
      throw new Error(
        `Transaction ${txn.transactionId} has identical sender and receiver: ${txn.fromAccount}`
      );
    }
    if (txn.fromBank !== fromAcc.bank || txn.toBank !== toAcc.bank) {
      throw new Error(
        `Bank mismatch in transaction ${txn.transactionId} (${txn.fromBank}->${txn.toBank})`
      );
    }
    if (!Number.isFinite(txn.amount) || txn.amount <= 0) {
      throw new Error(
        `Transaction ${txn.transactionId} has non-positive amount: ${txn.amount}`
      );
    }

    const ts = txn.timestamp.getTime();
    if (ts < startMs || ts > endMs) {
      throw new Error(
        `Transaction ${txn.transactionId} timestamp ${txn.timestamp.toISOString()} is outside simulation window.`
      );
    }
  }

  return true;
}

/**
 * Generates an in-memory synthetic dataset deterministically using a seeded PRNG.
 * Ground-truth labels are stored separately from Account and Transaction records.
 */
export function generateSyntheticDataset(options = {}) {
  const seed = String(options.seed ?? DEFAULT_DATASET_CONFIG.seed);
  const accountCount = Number(options.accountCount ?? DEFAULT_DATASET_CONFIG.accountCount);
  const transactionCount = Number(
    options.transactionCount ?? DEFAULT_DATASET_CONFIG.transactionCount
  );
  const simulationDays = Number(
    options.simulationDays ?? DEFAULT_DATASET_CONFIG.simulationDays
  );
  const structuringThreshold = Number(
    options.structuringThreshold ?? DEFAULT_DATASET_CONFIG.structuringThreshold
  );
  const simulationStartDate = new Date(
    options.simulationStartDate ?? DEFAULT_DATASET_CONFIG.simulationStartDate
  );
  const simulationEndDate = new Date(
    simulationStartDate.getTime() + simulationDays * MS_PER_DAY - 1000
  );
  const name = options.name?.trim() || `NetraGraph Sim (${seed})`;

  const rng = createSeededRng(seed);
  const startMs = simulationStartDate.getTime();
  const endMs = simulationEndDate.getTime();
  const txScale = Math.min(1.5, Math.max(0.12, transactionCount / 10000));
  const idWidth = Math.max(5, String(accountCount).length);
  const txnWidth = Math.max(6, String(transactionCount).length);

  // Shuffle account IDs so roles are never correlated with numeric IDs
  const rawAccountIds = Array.from({ length: accountCount }, (_, i) =>
    formatAccountId(i + 1, idWidth)
  );
  const shuffledIds = rng.shuffle(rawAccountIds);
  let cursor = 0;

  const accounts = [];
  const accountMap = new Map();
  const labelMap = new Map();

  function registerAccount({
    bank,
    accountType,
    openDaysAgo,
    isSuspicious = false,
    patternId = 'NONE',
    patternType = 'NONE',
    accountRole = accountType,
    hardLegitimateType = 'NONE',
  }) {
    if (cursor >= shuffledIds.length) {
      throw new Error('Insufficient accountCount to allocate required dataset roles.');
    }
    const accountId = shuffledIds[cursor];
    cursor += 1;

    const openDate = new Date(startMs - openDaysAgo * MS_PER_DAY);
    const account = {
      accountId,
      bank,
      accountType,
      openDate,
      createdAt: simulationStartDate,
    };

    const label = {
      accountId,
      isSuspicious,
      patternId,
      patternType,
      accountRole,
      hardLegitimateType,
      plantedTransactionIds: [],
      createdAt: simulationStartDate,
    };

    accounts.push(account);
    accountMap.set(accountId, account);
    labelMap.set(accountId, label);
    return account;
  }

  // ---------------------------------------------------------------------------
  // 1. Allocate 10 Legitimate High-Volume Hubs + 4 Friends/Family Cycle Nodes
  // ---------------------------------------------------------------------------
  const slowMerchant = registerAccount({
    bank: 'Bank Alpha',
    accountType: 'Merchant',
    openDaysAgo: rng.int(850, 1400),
    hardLegitimateType: 'SLOW_MERCHANT',
  });
  const merchantBeta = registerAccount({
    bank: 'Bank Beta',
    accountType: 'Merchant',
    openDaysAgo: rng.int(700, 1300),
  });
  const merchantEpsilon = registerAccount({
    bank: 'Bank Epsilon',
    accountType: 'Merchant',
    openDaysAgo: rng.int(650, 1250),
  });
  const seasonalMerchant = registerAccount({
    bank: 'Bank Delta',
    accountType: 'Merchant',
    openDaysAgo: rng.int(720, 1150),
    hardLegitimateType: 'SEASONAL_MERCHANT',
  });

  const scheduledPayroll = registerAccount({
    bank: 'Bank Beta',
    accountType: 'Payroll',
    openDaysAgo: rng.int(1100, 1800),
    hardLegitimateType: 'SCHEDULED_PAYROLL',
  });
  const payrollGamma = registerAccount({
    bank: 'Bank Gamma',
    accountType: 'Payroll',
    openDaysAgo: rng.int(900, 1600),
  });

  const utilityAlpha = registerAccount({
    bank: 'Bank Alpha',
    accountType: 'Utility',
    openDaysAgo: rng.int(1200, 2000),
  });
  const utilityDelta = registerAccount({
    bank: 'Bank Delta',
    accountType: 'Utility',
    openDaysAgo: rng.int(1000, 1800),
  });

  const concentratedGateway = registerAccount({
    bank: 'Bank Gamma',
    accountType: 'Gateway',
    openDaysAgo: rng.int(950, 1500),
    hardLegitimateType: 'CONCENTRATED_GATEWAY',
  });
  const gatewayEpsilon = registerAccount({
    bank: 'Bank Epsilon',
    accountType: 'Gateway',
    openDaysAgo: rng.int(800, 1450),
  });

  const legitimateHubs = [
    slowMerchant,
    merchantBeta,
    merchantEpsilon,
    seasonalMerchant,
    scheduledPayroll,
    payrollGamma,
    utilityAlpha,
    utilityDelta,
    concentratedGateway,
    gatewayEpsilon,
  ];
  const merchantHubs = [slowMerchant, merchantBeta, merchantEpsilon, seasonalMerchant];
  const gatewayHubs = [concentratedGateway, gatewayEpsilon];
  const utilityHubs = [utilityAlpha, utilityDelta];

  const friendsCycleAccounts = [
    registerAccount({
      bank: 'Bank Alpha',
      accountType: 'Individual',
      openDaysAgo: rng.int(550, 1200),
      hardLegitimateType: 'FRIENDS_FAMILY_CYCLE',
    }),
    registerAccount({
      bank: 'Bank Beta',
      accountType: 'Individual',
      openDaysAgo: rng.int(550, 1200),
      hardLegitimateType: 'FRIENDS_FAMILY_CYCLE',
    }),
    registerAccount({
      bank: 'Bank Gamma',
      accountType: 'Individual',
      openDaysAgo: rng.int(550, 1200),
      hardLegitimateType: 'FRIENDS_FAMILY_CYCLE',
    }),
    registerAccount({
      bank: 'Bank Alpha',
      accountType: 'Individual',
      openDaysAgo: rng.int(550, 1200),
      hardLegitimateType: 'FRIENDS_FAMILY_CYCLE',
    }),
  ];

  // ---------------------------------------------------------------------------
  // 2. Allocate 6-7 Planted Suspicious Networks (30-60 accounts on default 800)
  // ---------------------------------------------------------------------------
  const compactMode = accountCount < 400;
  const patternDefinitions = [];

  // Network 1: PAT_01 (FAN_IN_FAN_OUT)
  const pat01Feeders = [];
  const pat01FeederCount = compactMode ? 3 : 5;
  for (let i = 0; i < pat01FeederCount; i += 1) {
    pat01Feeders.push(
      registerAccount({
        bank: BANKS[i % BANKS.length],
        accountType: 'Individual',
        openDaysAgo: rng.int(5, 32),
        isSuspicious: true,
        patternId: 'PAT_01',
        patternType: 'FAN_IN_FAN_OUT',
        accountRole: 'Mule',
      })
    );
  }
  const pat01HubA = registerAccount({
    bank: 'Bank Beta',
    accountType: 'Individual',
    openDaysAgo: rng.int(7, 24),
    isSuspicious: true,
    patternId: 'PAT_01',
    patternType: 'FAN_IN_FAN_OUT',
    accountRole: 'Mule',
  });
  const pat01HubB = registerAccount({
    bank: 'Bank Delta',
    accountType: 'Merchant', // Shell merchant appearance on onboarding
    openDaysAgo: rng.int(10, 28),
    isSuspicious: true,
    patternId: 'PAT_01',
    patternType: 'FAN_IN_FAN_OUT',
    accountRole: 'Mule',
  });
  const pat01Kingpin = registerAccount({
    bank: 'Bank Epsilon',
    accountType: 'Individual',
    openDaysAgo: rng.int(12, 40),
    isSuspicious: true,
    patternId: 'PAT_01',
    patternType: 'FAN_IN_FAN_OUT',
    accountRole: 'Kingpin',
  });
  patternDefinitions.push({
    patternId: 'PAT_01',
    patternType: 'FAN_IN_FAN_OUT',
    accounts: [...pat01Feeders, pat01HubA, pat01HubB, pat01Kingpin],
    description:
      'Feeder mules funnel funds into two intermediary accounts that rapidly forward consolidated sums cross-bank.',
  });

  // Network 2: PAT_02 (LAYERING_CHAIN)
  const pat02Count = compactMode ? 5 : 7;
  const pat02Accounts = [];
  for (let i = 0; i < pat02Count; i += 1) {
    pat02Accounts.push(
      registerAccount({
        bank: BANKS[(i * 2) % BANKS.length],
        accountType: 'Individual',
        openDaysAgo: rng.int(6, 35),
        isSuspicious: true,
        patternId: 'PAT_02',
        patternType: 'LAYERING_CHAIN',
        accountRole: i === pat02Count - 1 ? 'Kingpin' : 'Mule',
      })
    );
  }
  patternDefinitions.push({
    patternId: 'PAT_02',
    patternType: 'LAYERING_CHAIN',
    accounts: pat02Accounts,
    description:
      'Time-ordered multi-hop layering chain across all five banks with incremental skimming deductions.',
  });

  // Network 3: PAT_03 (CIRCULAR_FLOW)
  const pat03Count = compactMode ? 4 : 6;
  const pat03Accounts = [];
  for (let i = 0; i < pat03Count; i += 1) {
    pat03Accounts.push(
      registerAccount({
        bank: BANKS[(i + 1) % BANKS.length],
        accountType: i === 2 ? 'Merchant' : 'Individual',
        openDaysAgo: rng.int(9, 42),
        isSuspicious: true,
        patternId: 'PAT_03',
        patternType: 'CIRCULAR_FLOW',
        accountRole: i === 0 ? 'Kingpin' : 'Mule',
      })
    );
  }
  patternDefinitions.push({
    patternId: 'PAT_03',
    patternType: 'CIRCULAR_FLOW',
    accounts: pat03Accounts,
    description:
      'Directed cross-bank transaction cycles returning funds back to originating coordinators.',
  });

  // Network 4: PAT_04 (STRUCTURING)
  const pat04SmurfCount = compactMode ? 2 : 4;
  const pat04Smurfs = [];
  for (let i = 0; i < pat04SmurfCount; i += 1) {
    pat04Smurfs.push(
      registerAccount({
        bank: BANKS[i % BANKS.length],
        accountType: 'Individual',
        openDaysAgo: rng.int(8, 38),
        isSuspicious: true,
        patternId: 'PAT_04',
        patternType: 'STRUCTURING',
        accountRole: 'Mule',
      })
    );
  }
  const pat04Aggregators = [
    registerAccount({
      bank: 'Bank Gamma',
      accountType: 'Individual',
      openDaysAgo: rng.int(10, 29),
      isSuspicious: true,
      patternId: 'PAT_04',
      patternType: 'STRUCTURING',
      accountRole: 'Mule',
    }),
    registerAccount({
      bank: 'Bank Delta',
      accountType: 'Individual',
      openDaysAgo: rng.int(12, 31),
      isSuspicious: true,
      patternId: 'PAT_04',
      patternType: 'STRUCTURING',
      accountRole: 'Mule',
    }),
  ];
  const pat04Kingpin = registerAccount({
    bank: 'Bank Alpha',
    accountType: 'Individual',
    openDaysAgo: rng.int(15, 45),
    isSuspicious: true,
    patternId: 'PAT_04',
    patternType: 'STRUCTURING',
    accountRole: 'Kingpin',
  });
  patternDefinitions.push({
    patternId: 'PAT_04',
    patternType: 'STRUCTURING',
    accounts: [...pat04Smurfs, ...pat04Aggregators, pat04Kingpin],
    description:
      'Repeated threshold-adjacent deposits clustered in short bursts prior to cross-bank consolidation.',
  });

  // Network 5: PAT_05 (DORMANT_ACTIVE)
  const pat05DormantCount = compactMode ? 3 : 4;
  const pat05Dormants = [];
  for (let i = 0; i < pat05DormantCount; i += 1) {
    pat05Dormants.push(
      registerAccount({
        bank: BANKS[(i + 2) % BANKS.length],
        accountType: 'Individual',
        openDaysAgo: rng.int(220, 620), // Aged accounts that stay dormant early in simulation
        isSuspicious: true,
        patternId: 'PAT_05',
        patternType: 'DORMANT_ACTIVE',
        accountRole: 'Mule',
      })
    );
  }
  const pat05Feeder = registerAccount({
    bank: 'Bank Alpha',
    accountType: 'Individual',
    openDaysAgo: rng.int(14, 40),
    isSuspicious: true,
    patternId: 'PAT_05',
    patternType: 'DORMANT_ACTIVE',
    accountRole: 'Mule',
  });
  const pat05Exit = registerAccount({
    bank: 'Bank Epsilon',
    accountType: 'Individual',
    openDaysAgo: rng.int(18, 45),
    isSuspicious: true,
    patternId: 'PAT_05',
    patternType: 'DORMANT_ACTIVE',
    accountRole: 'Kingpin',
  });
  patternDefinitions.push({
    patternId: 'PAT_05',
    patternType: 'DORMANT_ACTIVE',
    accounts: [...pat05Dormants, pat05Feeder, pat05Exit],
    description:
      'Long-idle accounts exhibiting sudden high-value cross-bank inflows and rapid pass-through outflows.',
  });

  // Network 6: PAT_06 (CROSS_BANK_HOPPING)
  const pat06Count = compactMode ? 5 : 7;
  const pat06Accounts = [];
  for (let i = 0; i < pat06Count; i += 1) {
    pat06Accounts.push(
      registerAccount({
        bank: BANKS[i % BANKS.length],
        accountType: i === 3 ? 'Merchant' : 'Individual',
        openDaysAgo: rng.int(4, 26),
        isSuspicious: true,
        patternId: 'PAT_06',
        patternType: 'CROSS_BANK_HOPPING',
        accountRole: i === pat06Count - 1 ? 'Kingpin' : 'Mule',
      })
    );
  }
  patternDefinitions.push({
    patternId: 'PAT_06',
    patternType: 'CROSS_BANK_HOPPING',
    accounts: pat06Accounts,
    description:
      'Rapid cross-institution sprints routing funds across all five fictional banks within narrow intervals.',
  });

  // Optional Network 7 when accountCount >= 550: secondary fan-in/fan-out bridge
  if (accountCount >= 550) {
    const pat07Accounts = [
      registerAccount({
        bank: 'Bank Alpha',
        accountType: 'Individual',
        openDaysAgo: rng.int(5, 21),
        isSuspicious: true,
        patternId: 'PAT_07',
        patternType: 'FAN_IN_FAN_OUT',
        accountRole: 'Mule',
      }),
      registerAccount({
        bank: 'Bank Gamma',
        accountType: 'Individual',
        openDaysAgo: rng.int(6, 22),
        isSuspicious: true,
        patternId: 'PAT_07',
        patternType: 'FAN_IN_FAN_OUT',
        accountRole: 'Mule',
      }),
      registerAccount({
        bank: 'Bank Delta',
        accountType: 'Individual',
        openDaysAgo: rng.int(5, 19),
        isSuspicious: true,
        patternId: 'PAT_07',
        patternType: 'FAN_IN_FAN_OUT',
        accountRole: 'Mule',
      }),
      registerAccount({
        bank: 'Bank Beta',
        accountType: 'Individual',
        openDaysAgo: rng.int(7, 25),
        isSuspicious: true,
        patternId: 'PAT_07',
        patternType: 'FAN_IN_FAN_OUT',
        accountRole: 'Mule',
      }),
      registerAccount({
        bank: 'Bank Epsilon',
        accountType: 'Individual',
        openDaysAgo: rng.int(10, 30),
        isSuspicious: true,
        patternId: 'PAT_07',
        patternType: 'FAN_IN_FAN_OUT',
        accountRole: 'Kingpin',
      }),
    ];
    patternDefinitions.push({
      patternId: 'PAT_07',
      patternType: 'FAN_IN_FAN_OUT',
      accounts: pat07Accounts,
      description:
        'Secondary cross-bank collection hub aggregating rapid inflows before concentrated exit transfer.',
    });
  }

  // ---------------------------------------------------------------------------
  // 3. Allocate Remaining Legitimate Individual Accounts
  // ---------------------------------------------------------------------------
  const regularIndividuals = [];
  while (cursor < shuffledIds.length) {
    const isNewLegit = rng.next() < 0.08;
    const acc = registerAccount({
      bank: rng.pick(BANKS),
      accountType: 'Individual',
      openDaysAgo: isNewLegit ? rng.int(14, 75) : rng.int(90, 1800),
      accountRole: 'Individual',
    });
    regularIndividuals.push(acc);
  }

  // ---------------------------------------------------------------------------
  // 4. Generate Transactions (Legitimate Hubs + Planted Patterns + Organic Noise)
  // ---------------------------------------------------------------------------
  const rawTransactions = [];
  let seqIndex = 0;

  function pushTxn({ fromAcc, toAcc, tsMs, amount, channel, patternId = null }) {
    if (!fromAcc || !toAcc || fromAcc.accountId === toAcc.accountId) return;
    seqIndex += 1;
    const clampedTs = clampTimestamp(tsMs, startMs, endMs);
    const chosenChannel =
      channel ||
      (fromAcc.bank === toAcc.bank
        ? rng.pick(['INTERNAL', 'UPI', 'ACH'])
        : rng.pick(['ACH', 'WIRE', 'IMPS', 'UPI']));

    rawTransactions.push({
      timestamp: new Date(clampedTs),
      fromAccount: fromAcc.accountId,
      toAccount: toAcc.accountId,
      amount: roundAmount(amount),
      channel: chosenChannel,
      fromBank: fromAcc.bank,
      toBank: toAcc.bank,
      createdAt: simulationStartDate,
      _seq: seqIndex,
      _patternId: patternId,
    });
  }

  // A) Planted Suspicious Pattern Transactions
  // PAT_01: FAN_IN_FAN_OUT (4 waves)
  const pat01Waves = compactMode ? 2 : 4;
  for (let w = 0; w < pat01Waves; w += 1) {
    const waveDay = Math.min(simulationDays - 2, 3 + w * 6);
    const baseWaveMs = startMs + waveDay * MS_PER_DAY + rng.int(8, 13) * MS_PER_HOUR;

    const hubATotal = [];
    const hubBTotal = [];
    pat01Feeders.forEach((feeder, idx) => {
      const targetHub = idx % 2 === 0 ? pat01HubA : pat01HubB;
      const amt = rng.amount(2400, 6200);
      const inTs = baseWaveMs + idx * rng.int(4, 14) * MS_PER_MINUTE;
      pushTxn({
        fromAcc: feeder,
        toAcc: targetHub,
        tsMs: inTs,
        amount: amt,
        channel: feeder.bank === targetHub.bank ? 'IMPS' : 'WIRE',
        patternId: 'PAT_01',
      });
      if (targetHub === pat01HubA) hubATotal.push({ amt, ts: inTs });
      else hubBTotal.push({ amt, ts: inTs });
    });

    if (hubATotal.length > 0) {
      const sumA = hubATotal.reduce((s, x) => s + x.amt, 0);
      const lastInA = Math.max(...hubATotal.map((x) => x.ts));
      pushTxn({
        fromAcc: pat01HubA,
        toAcc: pat01Kingpin,
        tsMs: lastInA + rng.int(18, 65) * MS_PER_MINUTE,
        amount: sumA * rng.float(0.9, 0.96),
        channel: 'WIRE',
        patternId: 'PAT_01',
      });
    }
    if (hubBTotal.length > 0) {
      const sumB = hubBTotal.reduce((s, x) => s + x.amt, 0);
      const lastInB = Math.max(...hubBTotal.map((x) => x.ts));
      pushTxn({
        fromAcc: pat01HubB,
        toAcc: pat01Kingpin,
        tsMs: lastInB + rng.int(22, 80) * MS_PER_MINUTE,
        amount: sumB * rng.float(0.89, 0.95),
        channel: 'WIRE',
        patternId: 'PAT_01',
      });
    }
  }

  // PAT_02: LAYERING_CHAIN (time-ordered 5-hop chains across banks)
  const pat02Waves = compactMode ? 2 : 4;
  for (let w = 0; w < pat02Waves; w += 1) {
    const waveDay = Math.min(simulationDays - 2, 2 + w * 6);
    let currentTs = startMs + waveDay * MS_PER_DAY + rng.int(9, 14) * MS_PER_HOUR;
    let currentAmt = rng.amount(14500, 26000);
    const chainNodes = w % 2 === 0 ? pat02Accounts.slice(0, 5) : [
      pat02Accounts[0],
      pat02Accounts[1],
      ...pat02Accounts.slice(4),
    ];

    for (let i = 0; i < chainNodes.length - 1; i += 1) {
      pushTxn({
        fromAcc: chainNodes[i],
        toAcc: chainNodes[i + 1],
        tsMs: currentTs,
        amount: currentAmt,
        channel: 'WIRE',
        patternId: 'PAT_02',
      });
      currentTs += rng.int(15, 55) * MS_PER_MINUTE;
      currentAmt *= rng.float(0.955, 0.985);
    }
  }

  // PAT_03: CIRCULAR_FLOW (directed time-ordered cycles A -> B -> C -> D -> A)
  const pat03Waves = compactMode ? 2 : 3;
  for (let w = 0; w < pat03Waves; w += 1) {
    const waveDay = Math.min(simulationDays - 2, 4 + w * 7);
    let ts = startMs + waveDay * MS_PER_DAY + rng.int(10, 15) * MS_PER_HOUR;
    let amt = rng.amount(8500, 15500);
    const primaryRing = pat03Accounts.slice(0, 4);
    for (let i = 0; i < primaryRing.length; i += 1) {
      const nextIdx = (i + 1) % primaryRing.length;
      pushTxn({
        fromAcc: primaryRing[i],
        toAcc: primaryRing[nextIdx],
        tsMs: ts,
        amount: amt,
        channel: 'IMPS',
        patternId: 'PAT_03',
      });
      ts += rng.int(18, 50) * MS_PER_MINUTE;
      amt *= rng.float(0.96, 0.99);
    }

    if (pat03Accounts.length >= 6) {
      let subTs = startMs + (waveDay + 1) * MS_PER_DAY + rng.int(10, 15) * MS_PER_HOUR;
      let subAmt = rng.amount(5200, 9400);
      const subRing = [pat03Accounts[1], pat03Accounts[4], pat03Accounts[5]];
      for (let i = 0; i < subRing.length; i += 1) {
        pushTxn({
          fromAcc: subRing[i],
          toAcc: subRing[(i + 1) % subRing.length],
          tsMs: subTs,
          amount: subAmt,
          channel: 'WIRE',
          patternId: 'PAT_03',
        });
        subTs += rng.int(20, 60) * MS_PER_MINUTE;
        subAmt *= rng.float(0.96, 0.99);
      }
    }
  }

  // PAT_04: STRUCTURING (repeated deposits just below threshold)
  const pat04Waves = compactMode ? 2 : 4;
  for (let w = 0; w < pat04Waves; w += 1) {
    const waveDay = Math.min(simulationDays - 2, 4 + w * 6);
    const baseMs = startMs + waveDay * MS_PER_DAY + rng.int(8, 12) * MS_PER_HOUR;
    const aggTotals = [0, 0];
    const aggLatestTs = [baseMs, baseMs];

    pat04Smurfs.forEach((smurf, sIdx) => {
      const targetAggIdx = sIdx % 2;
      const targetAgg = pat04Aggregators[targetAggIdx];
      const smurfBursts = compactMode ? 2 : 3;
      for (let b = 0; b < smurfBursts; b += 1) {
        const amt = rng.amount(
          structuringThreshold * 0.87,
          structuringThreshold * 0.985
        );
        const ts = baseMs + (sIdx * 25 + b * 38) * MS_PER_MINUTE;
        pushTxn({
          fromAcc: smurf,
          toAcc: targetAgg,
          tsMs: ts,
          amount: amt,
          channel: rng.pick(['ACH', 'IMPS']),
          patternId: 'PAT_04',
        });
        aggTotals[targetAggIdx] += amt;
        aggLatestTs[targetAggIdx] = Math.max(aggLatestTs[targetAggIdx], ts);
      }
    });

    pat04Aggregators.forEach((agg, idx) => {
      if (aggTotals[idx] > 0) {
        pushTxn({
          fromAcc: agg,
          toAcc: pat04Kingpin,
          tsMs: aggLatestTs[idx] + rng.int(25, 95) * MS_PER_MINUTE,
          amount: aggTotals[idx] * rng.float(0.91, 0.96),
          channel: 'WIRE',
          patternId: 'PAT_04',
        });
      }
    });
  }

  // PAT_05: DORMANT_ACTIVE (dormant first 65% of window, sudden rapid cross-bank burst late)
  const dormantWakeStartDay = Math.max(4, Math.floor(simulationDays * 0.67));
  pat05Dormants.forEach((dormant, dIdx) => {
    // Optional tiny early-period trickle for realism
    if (dIdx % 2 === 0) {
      pushTxn({
        fromAcc: dormant,
        toAcc: rng.pick(utilityHubs),
        tsMs: startMs + rng.int(1, 3) * MS_PER_DAY + rng.int(9, 17) * MS_PER_HOUR,
        amount: rng.amount(18, 42),
        channel: 'ACH',
        patternId: 'PAT_05',
      });
    }

    const burstWaves = compactMode ? 1 : 2;
    for (let w = 0; w < burstWaves; w += 1) {
      const wakeDay = Math.min(simulationDays - 1, dormantWakeStartDay + dIdx + w * 2);
      const wakeMs = startMs + wakeDay * MS_PER_DAY + rng.int(9, 15) * MS_PER_HOUR;
      const inflowCount = 2;
      let sumIn = 0;
      let lastIn = wakeMs;
      for (let k = 0; k < inflowCount; k += 1) {
        const amt = rng.amount(6500, 14500);
        const ts = wakeMs + k * rng.int(10, 30) * MS_PER_MINUTE;
        pushTxn({
          fromAcc: pat05Feeder,
          toAcc: dormant,
          tsMs: ts,
          amount: amt,
          channel: 'WIRE',
          patternId: 'PAT_05',
        });
        sumIn += amt;
        lastIn = Math.max(lastIn, ts);
      }

      pushTxn({
        fromAcc: dormant,
        toAcc: pat05Exit,
        tsMs: lastIn + rng.int(20, 70) * MS_PER_MINUTE,
        amount: sumIn * rng.float(0.91, 0.96),
        channel: 'WIRE',
        patternId: 'PAT_05',
      });
    }
  });

  // PAT_06: CROSS_BANK_HOPPING (rapid multi-bank sprint across all 5 banks)
  const pat06Waves = compactMode ? 2 : 4;
  for (let w = 0; w < pat06Waves; w += 1) {
    const waveDay = Math.min(simulationDays - 2, 5 + w * 6);
    let ts = startMs + waveDay * MS_PER_DAY + rng.int(10, 16) * MS_PER_HOUR;
    let amt = rng.amount(9500, 21000);
    for (let i = 0; i < pat06Accounts.length - 1; i += 1) {
      pushTxn({
        fromAcc: pat06Accounts[i],
        toAcc: pat06Accounts[i + 1],
        tsMs: ts,
        amount: amt,
        channel: rng.pick(['WIRE', 'IMPS']),
        patternId: 'PAT_06',
      });
      ts += rng.int(10, 32) * MS_PER_MINUTE;
      amt *= rng.float(0.96, 0.985);
    }
  }

  // Optional PAT_07: Secondary Fan-in / Fan-out Bridge
  if (accountCount >= 550) {
    const pat07Def = patternDefinitions.find((p) => p.patternId === 'PAT_07');
    const [f1, f2, f3, bridge, collector] = pat07Def.accounts;
    for (let w = 0; w < 3; w += 1) {
      const waveDay = Math.min(simulationDays - 2, 7 + w * 7);
      const baseMs = startMs + waveDay * MS_PER_DAY + rng.int(11, 16) * MS_PER_HOUR;
      const feeders = [f1, f2, f3];
      let sum = 0;
      let latest = baseMs;
      feeders.forEach((f, idx) => {
        const amt = rng.amount(3100, 7400);
        const ts = baseMs + idx * rng.int(8, 20) * MS_PER_MINUTE;
        pushTxn({
          fromAcc: f,
          toAcc: bridge,
          tsMs: ts,
          amount: amt,
          channel: 'IMPS',
          patternId: 'PAT_07',
        });
        sum += amt;
        latest = Math.max(latest, ts);
      });
      pushTxn({
        fromAcc: bridge,
        toAcc: collector,
        tsMs: latest + rng.int(20, 60) * MS_PER_MINUTE,
        amount: sum * rng.float(0.91, 0.96),
        channel: 'WIRE',
        patternId: 'PAT_07',
      });
    }
  }

  // B) Hard Legitimate Hub & Benchmark Transactions
  const customerPool = regularIndividuals.length > 0 ? regularIndividuals : friendsCycleAccounts;

  // 1. SLOW_MERCHANT: High fan-in, diverse & repeat customers, 48-72h settlement cycles
  const slowCustCount = Math.min(customerPool.length, Math.max(18, Math.round(75 * txScale)));
  const slowCustomers = rng.sample(customerPool, slowCustCount);
  const slowTxnsTarget = Math.max(30, Math.round(220 * txScale));
  const slowBatchBuckets = new Map();
  for (let i = 0; i < slowTxnsTarget; i += 1) {
    const cust = rng.pick(slowCustomers);
    const day = rng.int(0, simulationDays - 4);
    const ts = startMs + day * MS_PER_DAY + rng.int(8, 21) * MS_PER_HOUR + rng.int(0, 59) * MS_PER_MINUTE;
    const amt = rng.amount(28, 380);
    pushTxn({
      fromAcc: cust,
      toAcc: slowMerchant,
      tsMs: ts,
      amount: amt,
      channel: rng.pick(['CARD', 'UPI']),
    });
    const bucket = Math.floor(day / 3);
    slowBatchBuckets.set(bucket, (slowBatchBuckets.get(bucket) || 0) + amt);
  }
  for (const [bucket, total] of slowBatchBuckets.entries()) {
    const settleDay = Math.min(simulationDays - 1, bucket * 3 + 3);
    pushTxn({
      fromAcc: slowMerchant,
      toAcc: utilityAlpha,
      tsMs: startMs + settleDay * MS_PER_DAY + 17 * MS_PER_HOUR,
      amount: total * 0.91,
      channel: 'ACH',
    });
  }

  // 2. SCHEDULED_PAYROLL & Payroll Gamma: Fixed scheduled payday fan-out
  const payrollEmployees = rng.sample(
    customerPool,
    Math.min(customerPool.length, Math.max(12, Math.round(48 * Math.min(1, txScale * 1.4))))
  );
  const paydays = simulationDays >= 20 ? [4, 19] : [Math.max(2, Math.floor(simulationDays / 2))];
  for (const payDay of paydays) {
    const salaries = payrollEmployees.map((emp, idx) => ({
      emp,
      salary: roundAmount(1950 + ((idx * 173) % 2800)),
    }));
    const totalPayroll = salaries.reduce((s, item) => s + item.salary, 0);

    // Corporate funding transfer 2 days prior to payday
    const fundDay = Math.max(0, payDay - 2);
    pushTxn({
      fromAcc: gatewayEpsilon,
      toAcc: scheduledPayroll,
      tsMs: startMs + fundDay * MS_PER_DAY + 10 * MS_PER_HOUR,
      amount: totalPayroll * 1.02,
      channel: 'ACH',
    });

    salaries.forEach(({ emp, salary }, idx) => {
      pushTxn({
        fromAcc: scheduledPayroll,
        toAcc: emp,
        tsMs: startMs + payDay * MS_PER_DAY + 9 * MS_PER_HOUR + idx * MS_PER_MINUTE,
        amount: salary,
        channel: 'ACH',
      });
    });
  }

  // Secondary Payroll Gamma
  const gammaEmployees = rng.sample(
    customerPool,
    Math.min(customerPool.length, Math.max(8, Math.round(28 * Math.min(1, txScale * 1.4))))
  );
  for (const payDay of paydays) {
    const totalGamma = gammaEmployees.length * 2400;
    pushTxn({
      fromAcc: gatewayEpsilon,
      toAcc: payrollGamma,
      tsMs: startMs + Math.max(0, payDay - 1) * MS_PER_DAY + 11 * MS_PER_HOUR,
      amount: totalGamma * 1.02,
      channel: 'ACH',
    });
    gammaEmployees.forEach((emp, idx) => {
      pushTxn({
        fromAcc: payrollGamma,
        toAcc: emp,
        tsMs: startMs + payDay * MS_PER_DAY + 10 * MS_PER_HOUR + idx * MS_PER_MINUTE,
        amount: 2100 + ((idx * 137) % 900),
        channel: 'ACH',
      });
    });
  }

  // 3. CONCENTRATED_GATEWAY: High incoming customer diversity, predictable 48h concentrated settlements
  const gwCustomerCount = Math.min(customerPool.length, Math.max(25, Math.round(130 * txScale)));
  const gwCustomers = rng.sample(customerPool, gwCustomerCount);
  const gwTxnTarget = Math.max(35, Math.round(280 * txScale));
  const gwDestinations = [merchantBeta, merchantEpsilon, seasonalMerchant];
  const gwBuckets = new Map();

  for (let i = 0; i < gwTxnTarget; i += 1) {
    const cust = rng.pick(gwCustomers);
    const day = rng.int(0, simulationDays - 3);
    const ts = startMs + day * MS_PER_DAY + rng.int(7, 22) * MS_PER_HOUR + rng.int(0, 59) * MS_PER_MINUTE;
    const amt = rng.amount(22, 540);
    pushTxn({
      fromAcc: cust,
      toAcc: concentratedGateway,
      tsMs: ts,
      amount: amt,
      channel: rng.pick(['CARD', 'UPI']),
    });
    const destIdx = i % gwDestinations.length;
    const bucketKey = `${Math.floor(day / 2)}_${destIdx}`;
    gwBuckets.set(bucketKey, (gwBuckets.get(bucketKey) || 0) + amt);
  }
  for (const [key, total] of gwBuckets.entries()) {
    const [bStr, dStr] = key.split('_');
    const settleDay = Math.min(simulationDays - 1, Number(bStr) * 2 + 2);
    const dest = gwDestinations[Number(dStr)];
    pushTxn({
      fromAcc: concentratedGateway,
      toAcc: dest,
      tsMs: startMs + settleDay * MS_PER_DAY + 18 * MS_PER_HOUR,
      amount: total * 0.975,
      channel: 'ACH',
    });
  }

  // 4. FRIENDS_FAMILY_CYCLE: Small, slow reciprocal P2P transfers among 4 established friends
  const ffRounds = compactMode ? 2 : 3;
  for (let r = 0; r < ffRounds; r += 1) {
    const baseDay = 2 + r * 8;
    for (let i = 0; i < friendsCycleAccounts.length; i += 1) {
      const sender = friendsCycleAccounts[i];
      const receiver = friendsCycleAccounts[(i + 1) % friendsCycleAccounts.length];
      const day = Math.min(simulationDays - 1, baseDay + i * 2);
      pushTxn({
        fromAcc: sender,
        toAcc: receiver,
        tsMs: startMs + day * MS_PER_DAY + rng.int(12, 20) * MS_PER_HOUR,
        amount: rng.amount(24, 165),
        channel: 'UPI',
      });
    }
  }

  // 5. SEASONAL_MERCHANT: Quiet days 1-18, legitimate sale spike days 19-27, slow settlement
  const quietDaysEnd = Math.max(4, Math.floor(simulationDays * 0.6));
  const surgeDaysEnd = Math.max(quietDaysEnd + 2, Math.floor(simulationDays * 0.9));
  const seasonalCustomers = rng.sample(
    customerPool,
    Math.min(customerPool.length, Math.max(20, Math.round(95 * txScale)))
  );
  const quietTxns = Math.max(6, Math.round(25 * txScale));
  for (let i = 0; i < quietTxns; i += 1) {
    const day = rng.int(0, quietDaysEnd - 1);
    pushTxn({
      fromAcc: rng.pick(seasonalCustomers),
      toAcc: seasonalMerchant,
      tsMs: startMs + day * MS_PER_DAY + rng.int(9, 20) * MS_PER_HOUR,
      amount: rng.amount(35, 220),
      channel: 'CARD',
    });
  }
  const surgeTxns = Math.max(25, Math.round(160 * txScale));
  const seasonalBuckets = new Map();
  for (let i = 0; i < surgeTxns; i += 1) {
    const day = rng.int(quietDaysEnd, surgeDaysEnd - 1);
    const amt = rng.amount(45, 340);
    pushTxn({
      fromAcc: rng.pick(seasonalCustomers),
      toAcc: seasonalMerchant,
      tsMs: startMs + day * MS_PER_DAY + rng.int(9, 22) * MS_PER_HOUR + rng.int(0, 59) * MS_PER_MINUTE,
      amount: amt,
      channel: rng.pick(['CARD', 'UPI']),
    });
    const b = Math.floor(day / 2);
    seasonalBuckets.set(b, (seasonalBuckets.get(b) || 0) + amt);
  }
  for (const [b, total] of seasonalBuckets.entries()) {
    const settleDay = Math.min(simulationDays - 1, b * 2 + 2);
    pushTxn({
      fromAcc: seasonalMerchant,
      toAcc: utilityDelta,
      tsMs: startMs + settleDay * MS_PER_DAY + 18 * MS_PER_HOUR,
      amount: total * 0.88,
      channel: 'ACH',
    });
  }

  // ---------------------------------------------------------------------------
  // 5. Fill Remaining Transactions with Organic Everyday Financial Activity
  // ---------------------------------------------------------------------------
  const nonMerchantHubs = [merchantBeta, merchantEpsilon, ...utilityHubs, gatewayEpsilon];
  let safetyCounter = 0;
  const maxSafety = transactionCount * 5;

  while (rawTransactions.length < transactionCount && safetyCounter < maxSafety) {
    safetyCounter += 1;
    const roll = rng.next();
    const day = rng.int(0, simulationDays - 1);
    const tsMs =
      startMs +
      day * MS_PER_DAY +
      rng.int(7, 22) * MS_PER_HOUR +
      rng.int(0, 59) * MS_PER_MINUTE +
      rng.int(0, 59) * 1000;

    if (roll < 0.52) {
      // Individual -> Merchant / Gateway purchase (repeat & diverse buyers)
      const buyer = rng.pick(customerPool);
      const seller = rng.pick([...merchantHubs, ...gatewayHubs]);
      pushTxn({
        fromAcc: buyer,
        toAcc: seller,
        tsMs,
        amount: rng.amount(12, 460),
        channel: rng.pick(['CARD', 'UPI', 'ACH']),
      });
    } else if (roll < 0.72) {
      // Individual -> Utility monthly/weekly bill payment
      const payer = rng.pick(customerPool);
      const utility = rng.pick(utilityHubs);
      pushTxn({
        fromAcc: payer,
        toAcc: utility,
        tsMs,
        amount: rng.amount(45, 250),
        channel: rng.pick(['ACH', 'UPI']),
      });
    } else if (roll < 0.96) {
      // Individual -> Individual P2P transfer
      const sender = rng.pick(customerPool);
      const receiver = rng.pick(customerPool);
      if (sender.accountId !== receiver.accountId) {
        pushTxn({
          fromAcc: sender,
          toAcc: receiver,
          tsMs,
          amount: rng.amount(15, 780),
          channel: sender.bank === receiver.bank ? rng.pick(['INTERNAL', 'UPI']) : rng.pick(['UPI', 'IMPS', 'ACH']),
        });
      }
    } else {
      // Regular B2B settlement between legitimate hubs
      const hubA = rng.pick(nonMerchantHubs);
      const hubB = rng.pick(utilityHubs);
      if (hubA.accountId !== hubB.accountId) {
        pushTxn({
          fromAcc: hubA,
          toAcc: hubB,
          tsMs,
          amount: rng.amount(1200, 6500),
          channel: 'ACH',
        });
      }
    }
  }

  // If core transactions ever exceeded target transactionCount on a tiny config, trim non-pattern noise first
  let finalizedRaw = rawTransactions;
  if (rawTransactions.length > transactionCount) {
    const patternTxns = rawTransactions.filter((t) => t._patternId);
    const legitTxns = rawTransactions.filter((t) => !t._patternId);
    const allowedLegit = Math.max(0, transactionCount - patternTxns.length);
    finalizedRaw = [...patternTxns, ...legitTxns.slice(0, allowedLegit)].slice(
      0,
      transactionCount
    );
  }

  // Sort chronologically and assign final sequential unique transactionIds
  finalizedRaw.sort((a, b) => {
    const diff = a.timestamp.getTime() - b.timestamp.getTime();
    return diff !== 0 ? diff : a._seq - b._seq;
  });

  const patternTxnTracker = new Map();
  const patternAmountTracker = new Map();
  const transactions = finalizedRaw.map((raw, idx) => {
    const transactionId = formatTransactionId(idx + 1, txnWidth);
    if (raw._patternId) {
      if (!patternTxnTracker.has(raw._patternId)) {
        patternTxnTracker.set(raw._patternId, []);
        patternAmountTracker.set(raw._patternId, 0);
      }
      patternTxnTracker.get(raw._patternId).push(transactionId);
      patternAmountTracker.set(
        raw._patternId,
        patternAmountTracker.get(raw._patternId) + raw.amount
      );
    }

    return {
      transactionId,
      timestamp: raw.timestamp,
      fromAccount: raw.fromAccount,
      toAccount: raw.toAccount,
      amount: raw.amount,
      channel: raw.channel,
      fromBank: raw.fromBank,
      toBank: raw.toBank,
      createdAt: raw.createdAt,
    };
  });

  // Attach traceable plantedTransactionIds to suspicious Label records only
  for (const label of labelMap.values()) {
    if (label.isSuspicious && patternTxnTracker.has(label.patternId)) {
      label.plantedTransactionIds = patternTxnTracker.get(label.patternId);
    }
  }

  const labels = Array.from(labelMap.values());

  validateGeneratedDataset({
    accounts,
    transactions,
    labels,
    simulationStartDate,
    simulationEndDate,
  });

  const bankBreakdown = {};
  for (const bank of BANKS) bankBreakdown[bank] = 0;
  const accountTypeBreakdown = {};
  for (const acc of accounts) {
    bankBreakdown[acc.bank] = (bankBreakdown[acc.bank] || 0) + 1;
    accountTypeBreakdown[acc.accountType] =
      (accountTypeBreakdown[acc.accountType] || 0) + 1;
  }

  const suspiciousAccountsCount = labels.filter((l) => l.isSuspicious).length;
  const hardLegitimateCount = labels.filter(
    (l) => !l.isSuspicious && l.hardLegitimateType !== 'NONE'
  ).length;

  const patternSummary = patternDefinitions.map((pat) => ({
    patternId: pat.patternId,
    patternType: pat.patternType,
    accountCount: pat.accounts.length,
    transactionCount: (patternTxnTracker.get(pat.patternId) || []).length,
    totalAmount: roundAmount(patternAmountTracker.get(pat.patternId) || 0),
    description: pat.description,
  }));

  return {
    config: {
      name,
      seed,
      accountCount: accounts.length,
      transactionCount: transactions.length,
      simulationDays,
      structuringThreshold,
      simulationStartDate,
      simulationEndDate,
    },
    counts: {
      accounts: accounts.length,
      transactions: transactions.length,
      banks: BANKS.length,
      suspiciousAccounts: suspiciousAccountsCount,
      suspiciousNetworks: patternDefinitions.length,
      legitimateHubs: legitimateHubs.length,
      hardLegitimateAccounts: hardLegitimateCount,
    },
    bankBreakdown,
    accountTypeBreakdown,
    patternSummary,
    accounts,
    transactions,
    labels,
  };
}

async function insertInChunks(Model, docs, chunkSize = 2500) {
  for (let i = 0; i < docs.length; i += chunkSize) {
    await Model.insertMany(docs.slice(i, i + chunkSize), { ordered: true });
  }
}

/**
 * Generates a synthetic dataset and persists DatasetRun, Accounts, Transactions, and Labels in MongoDB.
 */
export async function createAndPersistDataset(options = {}) {
  const generated = generateSyntheticDataset(options);

  const datasetRun = await DatasetRun.create({
    name: generated.config.name,
    seed: generated.config.seed,
    config: {
      accountCount: generated.config.accountCount,
      transactionCount: generated.config.transactionCount,
      simulationDays: generated.config.simulationDays,
      structuringThreshold: generated.config.structuringThreshold,
      simulationStartDate: generated.config.simulationStartDate,
      simulationEndDate: generated.config.simulationEndDate,
    },
    counts: generated.counts,
    bankBreakdown: generated.bankBreakdown,
    accountTypeBreakdown: generated.accountTypeBreakdown,
    patternSummary: generated.patternSummary,
    analysisStatus: 'NOT_RUN',
  });

  const datasetId = datasetRun._id;

  try {
    const accountDocs = generated.accounts.map((a) => ({ ...a, datasetId }));
    const txnDocs = generated.transactions.map((t) => ({ ...t, datasetId }));
    const labelDocs = generated.labels.map((l) => ({ ...l, datasetId }));

    await insertInChunks(Account, accountDocs);
    await insertInChunks(Transaction, txnDocs);
    await insertInChunks(Label, labelDocs);

    return datasetRun;
  } catch (err) {
    // Clean up partial dataset records if persistence fails mid-way
    await Promise.all([
      Account.deleteMany({ datasetId }),
      Transaction.deleteMany({ datasetId }),
      Label.deleteMany({ datasetId }),
      DatasetRun.deleteOne({ _id: datasetId }),
    ]);
    throw err;
  }
}

export async function listDatasets() {
  return DatasetRun.find().sort({ createdAt: -1 }).lean();
}

export async function getDatasetById(datasetId) {
  if (!mongoose.Types.ObjectId.isValid(datasetId)) {
    return null;
  }
  return DatasetRun.findById(datasetId).lean();
}

export async function deleteDatasetById(datasetId) {
  if (!mongoose.Types.ObjectId.isValid(datasetId)) {
    return null;
  }
  const existing = await DatasetRun.findById(datasetId);
  if (!existing) {
    return null;
  }

  await Promise.all([
    Account.deleteMany({ datasetId }),
    Transaction.deleteMany({ datasetId }),
    Label.deleteMany({ datasetId }),
    Feature.deleteMany({ datasetId }),
    Prediction.deleteMany({ datasetId }),
    Cluster.deleteMany({ datasetId }),
    Evaluation.deleteMany({ datasetId }),
    DatasetRun.deleteOne({ _id: datasetId }),
  ]);

  invalidateGraphCache(datasetId);

  return existing;
}

function buildAppendedPattern({
  patternType,
  patternId,
  rng,
  startMs,
  simulationDays,
  structuringThreshold,
  allocateAccount,
  allocateTxn,
}) {
  const newPatternAccounts = [];
  const createdPatternTxns = [];
  let description = '';

  const bankPerm = rng.shuffle([...BANKS]);
  const pickBank = (idx) => bankPerm[idx % bankPerm.length];
  const waveDay = Math.max(2, Math.min(simulationDays - 2, rng.int(4, Math.max(5, simulationDays - 3))));
  const baseTs = startMs + waveDay * MS_PER_DAY + rng.int(9, 13) * MS_PER_HOUR;

  if (patternType === 'FAN_IN_FAN_OUT') {
    const hub = allocateAccount({
      bank: pickBank(0),
      accountType: 'Individual',
      openDaysAgo: rng.int(5, 22),
      isSuspicious: true,
      patternId,
      patternType,
      accountRole: 'Mule',
    });
    const kingpin = allocateAccount({
      bank: pickBank(1),
      accountType: 'Individual',
      openDaysAgo: rng.int(10, 35),
      isSuspicious: true,
      patternId,
      patternType,
      accountRole: 'Kingpin',
    });
    newPatternAccounts.push(hub, kingpin);

    let totalIn = 0;
    let lastInTs = baseTs;
    for (let i = 0; i < 4; i += 1) {
      const feeder = allocateAccount({
        bank: pickBank(i + 2),
        accountType: 'Individual',
        openDaysAgo: rng.int(8, 30),
        isSuspicious: true,
        patternId,
        patternType,
        accountRole: 'Mule',
      });
      newPatternAccounts.push(feeder);
      const amt = rng.amount(2800, 6200);
      const ts = baseTs + i * rng.int(5, 14) * MS_PER_MINUTE;
      totalIn += amt;
      lastInTs = ts;
      createdPatternTxns.push(
        allocateTxn({ fromAcc: feeder, toAcc: hub, tsMs: ts, amount: amt, channel: 'WIRE', patternId })
      );
    }
    createdPatternTxns.push(
      allocateTxn({
        fromAcc: hub,
        toAcc: kingpin,
        tsMs: lastInTs + rng.int(20, 55) * MS_PER_MINUTE,
        amount: totalIn * rng.float(0.9, 0.96),
        channel: 'WIRE',
        patternId,
      })
    );
    description = 'Appended cross-bank fan-in collector rapidly forwarding aggregated inflows.';
  } else if (patternType === 'LAYERING_CHAIN') {
    for (let i = 0; i < 5; i += 1) {
      newPatternAccounts.push(
        allocateAccount({
          bank: pickBank(i),
          accountType: 'Individual',
          openDaysAgo: rng.int(7, 40),
          isSuspicious: true,
          patternId,
          patternType,
          accountRole: i === 4 ? 'Kingpin' : 'Mule',
        })
      );
    }
    let ts = baseTs;
    let amt = rng.amount(14000, 24000);
    for (let i = 0; i < newPatternAccounts.length - 1; i += 1) {
      createdPatternTxns.push(
        allocateTxn({
          fromAcc: newPatternAccounts[i],
          toAcc: newPatternAccounts[i + 1],
          tsMs: ts,
          amount: amt,
          channel: 'WIRE',
          patternId,
        })
      );
      ts += rng.int(15, 45) * MS_PER_MINUTE;
      amt *= rng.float(0.955, 0.985);
    }
    description = 'Appended 5-hop time-ordered cross-bank layering chain.';
  } else if (patternType === 'CIRCULAR_FLOW') {
    for (let i = 0; i < 4; i += 1) {
      newPatternAccounts.push(
        allocateAccount({
          bank: pickBank(i),
          accountType: 'Individual',
          openDaysAgo: rng.int(10, 45),
          isSuspicious: true,
          patternId,
          patternType,
          accountRole: i === 0 ? 'Kingpin' : 'Mule',
        })
      );
    }
    let ts = baseTs;
    let amt = rng.amount(9000, 15000);
    for (let i = 0; i < newPatternAccounts.length; i += 1) {
      createdPatternTxns.push(
        allocateTxn({
          fromAcc: newPatternAccounts[i],
          toAcc: newPatternAccounts[(i + 1) % newPatternAccounts.length],
          tsMs: ts,
          amount: amt,
          channel: 'IMPS',
          patternId,
        })
      );
      ts += rng.int(18, 45) * MS_PER_MINUTE;
      amt *= rng.float(0.96, 0.99);
    }
    description = 'Appended time-ordered circular transaction ring returning funds to origin.';
  } else if (patternType === 'STRUCTURING') {
    const sender = allocateAccount({
      bank: pickBank(0),
      accountType: 'Individual',
      openDaysAgo: rng.int(15, 60),
      isSuspicious: true,
      patternId,
      patternType,
      accountRole: 'Kingpin',
    });
    const recA = allocateAccount({
      bank: pickBank(1),
      accountType: 'Individual',
      openDaysAgo: rng.int(12, 45),
      isSuspicious: true,
      patternId,
      patternType,
      accountRole: 'Mule',
    });
    const recB = allocateAccount({
      bank: pickBank(2),
      accountType: 'Individual',
      openDaysAgo: rng.int(12, 45),
      isSuspicious: true,
      patternId,
      patternType,
      accountRole: 'Mule',
    });
    newPatternAccounts.push(sender, recA, recB);

    for (let i = 0; i < 4; i += 1) {
      const target = i % 2 === 0 ? recA : recB;
      const amt = structuringThreshold * rng.float(0.9, 0.985);
      createdPatternTxns.push(
        allocateTxn({
          fromAcc: sender,
          toAcc: target,
          tsMs: baseTs + i * rng.int(12, 28) * MS_PER_MINUTE,
          amount: amt,
          channel: 'ACH',
          patternId,
        })
      );
    }
    description = 'Appended threshold-adjacent structured transfer burst.';
  } else if (patternType === 'DORMANT_ACTIVE') {
    const source = allocateAccount({
      bank: pickBank(0),
      accountType: 'Individual',
      openDaysAgo: rng.int(350, 700),
      isSuspicious: true,
      patternId,
      patternType,
      accountRole: 'Mule',
    });
    const dormantHub = allocateAccount({
      bank: pickBank(1),
      accountType: 'Individual',
      openDaysAgo: rng.int(400, 820),
      isSuspicious: true,
      patternId,
      patternType,
      accountRole: 'Mule',
    });
    const exitAcc = allocateAccount({
      bank: pickBank(2),
      accountType: 'Individual',
      openDaysAgo: rng.int(320, 650),
      isSuspicious: true,
      patternId,
      patternType,
      accountRole: 'Kingpin',
    });
    newPatternAccounts.push(source, dormantHub, exitAcc);

    const lateBase = startMs + Math.max(2, simulationDays - 4) * MS_PER_DAY + 10 * MS_PER_HOUR;
    const amt = rng.amount(16000, 24000);
    createdPatternTxns.push(
      allocateTxn({ fromAcc: source, toAcc: dormantHub, tsMs: lateBase, amount: amt, channel: 'WIRE', patternId }),
      allocateTxn({
        fromAcc: dormantHub,
        toAcc: exitAcc,
        tsMs: lateBase + rng.int(22, 55) * MS_PER_MINUTE,
        amount: amt * rng.float(0.92, 0.96),
        channel: 'WIRE',
        patternId,
      })
    );
    description = 'Appended dormant aged account waking suddenly for high-value forwarding.';
  } else if (patternType === 'CROSS_BANK_HOPPING') {
    for (let i = 0; i < 4; i += 1) {
      newPatternAccounts.push(
        allocateAccount({
          bank: pickBank(i),
          accountType: 'Individual',
          openDaysAgo: rng.int(8, 35),
          isSuspicious: true,
          patternId,
          patternType,
          accountRole: i === 3 ? 'Kingpin' : 'Mule',
        })
      );
    }
    let ts = baseTs;
    let amt = rng.amount(11500, 18500);
    for (let i = 0; i < newPatternAccounts.length - 1; i += 1) {
      createdPatternTxns.push(
        allocateTxn({
          fromAcc: newPatternAccounts[i],
          toAcc: newPatternAccounts[i + 1],
          tsMs: ts,
          amount: amt,
          channel: 'WIRE',
          patternId,
        })
      );
      ts += rng.int(12, 35) * MS_PER_MINUTE;
      amt *= rng.float(0.955, 0.985);
    }
    description = 'Appended rapid cross-bank multi-institution transfer sequence.';
  }

  const totalAmount = roundAmount(
    createdPatternTxns.reduce((sum, t) => sum + t.amount, 0)
  );

  return {
    accounts: newPatternAccounts,
    transactions: createdPatternTxns,
    summary: {
      patternId,
      patternType,
      accountCount: newPatternAccounts.length,
      transactionCount: createdPatternTxns.length,
      totalAmount,
      description,
    },
  };
}

/**
 * Appends additional synthetic accounts, transactions, custom records, or suspicious
 * patterns directly onto an existing DatasetRun in MongoDB while preserving ID uniqueness,
 * label isolation, positive amounts, and timeline invariants.
 */
export async function appendDataToDataset(datasetId, options = {}) {
  if (!mongoose.Types.ObjectId.isValid(datasetId)) {
    throw new AppError('Invalid dataset ID format.', 400);
  }

  const datasetRun = await DatasetRun.findById(datasetId);
  if (!datasetRun) {
    throw new AppError('Dataset run not found.', 404);
  }

  const addAccounts = Number(options.addAccounts ?? 0);
  const addTransactions = Number(options.addTransactions ?? 0);
  const addSuspiciousPattern = options.addSuspiciousPattern || 'NONE';
  const customAccount = options.customAccount || null;
  const customTransaction = options.customTransaction || null;

  const [existingAccounts, existingTxnIds] = await Promise.all([
    Account.find(
      { datasetId },
      { accountId: 1, bank: 1, accountType: 1, openDate: 1 }
    ).lean(),
    Transaction.find({ datasetId }, { transactionId: 1 }).lean(),
  ]);

  let maxAccNum = 0;
  const allAccountMap = new Map();
  for (const acc of existingAccounts) {
    allAccountMap.set(acc.accountId, acc);
    const match = /^ACC(\d+)$/.exec(acc.accountId);
    if (match) {
      maxAccNum = Math.max(maxAccNum, Number(match[1]));
    }
  }

  let maxTxnNum = 0;
  for (const txn of existingTxnIds) {
    const match = /^TXN(\d+)$/.exec(txn.transactionId);
    if (match) {
      maxTxnNum = Math.max(maxTxnNum, Number(match[1]));
    }
  }

  const startMs = new Date(datasetRun.config.simulationStartDate).getTime();
  const endMs = new Date(datasetRun.config.simulationEndDate).getTime();
  const simulationDays = datasetRun.config.simulationDays || 30;
  const structuringThreshold = datasetRun.config.structuringThreshold || 10000;

  const rngSeed = String(
    options.seed ??
      `${datasetRun.seed}-append-${existingAccounts.length}-${existingTxnIds.length}-${Date.now()}`
  );
  const rng = createSeededRng(rngSeed);

  let accSeq = maxAccNum;
  let txnSeq = maxTxnNum;
  const accWidth = Math.max(5, String(maxAccNum + addAccounts + 10).length);
  const txnWidth = Math.max(6, String(maxTxnNum + addTransactions + 50).length);

  const newAccounts = [];
  const newLabels = [];
  const newTransactions = [];
  const addedPatternSummaries = [];
  let addedHubsCount = 0;
  let addedSuspiciousCount = 0;

  function allocateAccount({
    bank,
    accountType = 'Individual',
    openDaysAgo = rng.int(60, 1200),
    isSuspicious = false,
    patternId = 'NONE',
    patternType = 'NONE',
    accountRole = accountType,
    hardLegitimateType = 'NONE',
  }) {
    accSeq += 1;
    let accountId = formatAccountId(accSeq, accWidth);
    while (allAccountMap.has(accountId)) {
      accSeq += 1;
      accountId = formatAccountId(accSeq, accWidth);
    }

    const account = {
      datasetId,
      accountId,
      bank,
      accountType,
      openDate: new Date(startMs - openDaysAgo * MS_PER_DAY),
      createdAt: new Date(),
    };
    const label = {
      datasetId,
      accountId,
      isSuspicious,
      patternId,
      patternType,
      accountRole,
      hardLegitimateType,
      plantedTransactionIds: [],
      createdAt: new Date(),
    };

    newAccounts.push(account);
    newLabels.push(label);
    allAccountMap.set(accountId, account);
    if (isSuspicious) addedSuspiciousCount += 1;
    if (!isSuspicious && accountType !== 'Individual') addedHubsCount += 1;
    return account;
  }

  function allocateTxn({ fromAcc, toAcc, tsMs, amount, channel, patternId = null }) {
    if (!fromAcc || !toAcc || fromAcc.accountId === toAcc.accountId) return null;
    txnSeq += 1;
    const transactionId = formatTransactionId(txnSeq, txnWidth);
    const chosenChannel =
      channel ||
      (fromAcc.bank === toAcc.bank
        ? rng.pick(['INTERNAL', 'UPI', 'ACH'])
        : rng.pick(['ACH', 'WIRE', 'IMPS', 'UPI']));

    const txn = {
      datasetId,
      transactionId,
      timestamp: new Date(clampTimestamp(tsMs, startMs, endMs)),
      fromAccount: fromAcc.accountId,
      toAccount: toAcc.accountId,
      amount: roundAmount(amount),
      channel: chosenChannel,
      fromBank: fromAcc.bank,
      toBank: toAcc.bank,
      createdAt: new Date(),
      _patternId: patternId,
    };
    newTransactions.push(txn);
    return txn;
  }

  // 1. Custom single account addition (if provided)
  if (customAccount) {
    allocateAccount({
      bank: customAccount.bank,
      accountType: customAccount.accountType || 'Individual',
      openDaysAgo: customAccount.openDaysAgo ?? rng.int(90, 900),
      accountRole: customAccount.accountType || 'Individual',
    });
  }

  // 2. Bulk synthetic accounts
  for (let i = 0; i < addAccounts; i += 1) {
    const roll = rng.next();
    let accountType = 'Individual';
    if (roll > 0.96) accountType = 'Gateway';
    else if (roll > 0.93) accountType = 'Utility';
    else if (roll > 0.89) accountType = 'Payroll';
    else if (roll > 0.77) accountType = 'Merchant';

    allocateAccount({
      bank: rng.pick(BANKS),
      accountType,
      openDaysAgo: accountType === 'Individual' ? rng.int(30, 1500) : rng.int(365, 1800),
      accountRole: accountType,
    });
  }

  // 3. Optional additional planted suspicious network ring
  const patternTxnTracker = new Map();
  if (addSuspiciousPattern && addSuspiciousPattern !== 'NONE') {
    const nextPatNum = (datasetRun.patternSummary?.length || 0) + 1;
    const patternId = `PAT_${String(nextPatNum).padStart(2, '0')}`;
    const appendedPat = buildAppendedPattern({
      patternType: addSuspiciousPattern,
      patternId,
      rng,
      startMs,
      simulationDays,
      structuringThreshold,
      allocateAccount,
      allocateTxn,
    });
    addedPatternSummaries.push(appendedPat.summary);
    patternTxnTracker.set(
      patternId,
      appendedPat.transactions.filter(Boolean).map((t) => t.transactionId)
    );
  }

  // 4. Custom single transaction (if provided)
  if (customTransaction) {
    const fromId = customTransaction.fromAccount.trim().toUpperCase();
    const toId = customTransaction.toAccount.trim().toUpperCase();
    const fromAcc = allAccountMap.get(fromId);
    const toAcc = allAccountMap.get(toId);
    if (!fromAcc) {
      throw new AppError(`Sender account "${fromId}" does not exist in this dataset.`, 400);
    }
    if (!toAcc) {
      throw new AppError(`Receiver account "${toId}" does not exist in this dataset.`, 400);
    }
    if (fromId === toId) {
      throw new AppError('Sender and receiver accounts must be different.', 400);
    }
    const dayOffset = Math.min(
      simulationDays - 1,
      Math.max(1, Number(customTransaction.dayOffset ?? Math.floor(simulationDays / 2)))
    );
    allocateTxn({
      fromAcc,
      toAcc,
      tsMs: startMs + dayOffset * MS_PER_DAY + rng.int(9, 17) * MS_PER_HOUR,
      amount: customTransaction.amount,
      channel: customTransaction.channel,
    });
  }

  // 5. Bulk synthetic transactions connecting existing & newly added accounts
  const allAccountsList = Array.from(allAccountMap.values());
  if (addTransactions > 0) {
    if (allAccountsList.length < 2) {
      throw new AppError('Need at least 2 accounts in the dataset to add transactions.', 400);
    }
    const newlyCreatedRegular = newAccounts.filter((a) =>
      newLabels.find((l) => l.accountId === a.accountId && !l.isSuspicious)
    );

    for (let i = 0; i < addTransactions; i += 1) {
      const useNewSide = newlyCreatedRegular.length > 0 && rng.next() < 0.6;
      const fromAcc = useNewSide && rng.next() < 0.5
        ? rng.pick(newlyCreatedRegular)
        : rng.pick(allAccountsList);
      let toAcc = useNewSide && rng.next() >= 0.5
        ? rng.pick(newlyCreatedRegular)
        : rng.pick(allAccountsList);

      if (toAcc.accountId === fromAcc.accountId) {
        toAcc = allAccountsList.find((a) => a.accountId !== fromAcc.accountId);
      }

      const day = rng.int(0, simulationDays - 1);
      const tsMs = startMs + day * MS_PER_DAY + rng.int(7, 22) * MS_PER_HOUR + rng.int(0, 59) * MS_PER_MINUTE;
      const amount =
        toAcc.accountType === 'Merchant'
          ? rng.amount(18, 420)
          : fromAcc.accountType === 'Payroll'
            ? rng.amount(1400, 4800)
            : rng.amount(35, 2200);

      allocateTxn({ fromAcc, toAcc, tsMs, amount });
    }
  }

  if (newAccounts.length === 0 && newTransactions.length === 0) {
    throw new AppError(
      'Specify at least one new account, transaction, custom transfer, or suspicious pattern to append.',
      400
    );
  }

  // Attach planted transaction IDs to new suspicious labels
  for (const lbl of newLabels) {
    if (lbl.isSuspicious && patternTxnTracker.has(lbl.patternId)) {
      lbl.plantedTransactionIds = patternTxnTracker.get(lbl.patternId);
    }
  }

  const cleanTxnDocs = newTransactions.map(({ _patternId, ...doc }) => doc);

  if (newAccounts.length > 0) {
    await insertInChunks(Account, newAccounts);
    await insertInChunks(Label, newLabels);
  }
  if (cleanTxnDocs.length > 0) {
    await insertInChunks(Transaction, cleanTxnDocs);
  }

  // Update DatasetRun metadata & invalidate graph cache
  datasetRun.counts.accounts += newAccounts.length;
  datasetRun.counts.transactions += cleanTxnDocs.length;
  datasetRun.counts.suspiciousAccounts += addedSuspiciousCount;
  datasetRun.counts.suspiciousNetworks += addedPatternSummaries.length;
  datasetRun.counts.legitimateHubs += addedHubsCount;
  datasetRun.config.accountCount = datasetRun.counts.accounts;
  datasetRun.config.transactionCount = datasetRun.counts.transactions;

  for (const acc of newAccounts) {
    const prevBank = datasetRun.bankBreakdown.get(acc.bank) || 0;
    datasetRun.bankBreakdown.set(acc.bank, prevBank + 1);
    const prevType = datasetRun.accountTypeBreakdown.get(acc.accountType) || 0;
    datasetRun.accountTypeBreakdown.set(acc.accountType, prevType + 1);
  }
  if (addedPatternSummaries.length > 0) {
    datasetRun.patternSummary.push(...addedPatternSummaries);
  }

  datasetRun.analysisStatus = 'NOT_RUN';
  await datasetRun.save();

  invalidateGraphCache(datasetId);

  return {
    datasetRun: datasetRun.toObject(),
    addedSummary: {
      accountsAdded: newAccounts.length,
      transactionsAdded: cleanTxnDocs.length,
      suspiciousNetworksAdded: addedPatternSummaries.length,
      createdAccountIds: newAccounts.slice(0, 10).map((a) => a.accountId),
      createdTransactionIds: cleanTxnDocs.slice(0, 10).map((t) => t.transactionId),
    },
  };
}
