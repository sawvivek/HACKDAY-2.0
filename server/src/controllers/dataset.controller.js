import { z } from 'zod';
import {
  BANKS,
  CHANNELS,
  PATTERN_TYPES,
  VISIBLE_ACCOUNT_TYPES,
} from '../config/constants.js';
import Account from '../models/Account.js';
import Transaction from '../models/Transaction.js';
import {
  appendDataToDataset,
  createAndPersistDataset,
  deleteDatasetById,
  getDatasetById,
  listDatasets,
} from '../services/dataGenerator.service.js';
import { runFullAnalysisPipeline } from '../services/analysisPipeline.service.js';
import { AppError } from '../middleware/errorHandler.js';

export const generateDatasetSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  seed: z
    .union([z.string().trim().min(1).max(64), z.number()])
    .transform((val) => String(val))
    .optional(),
  accountCount: z.coerce.number().int().min(100).max(2000).default(800),
  transactionCount: z.coerce.number().int().min(500).max(30000).default(10000),
  simulationDays: z.coerce.number().int().min(7).max(90).default(30),
  structuringThreshold: z.coerce.number().min(1000).max(100000).default(10000),
});

export const appendDatasetSchema = z.object({
  addAccounts: z.coerce.number().int().min(0).max(1000).default(0),
  addTransactions: z.coerce.number().int().min(0).max(15000).default(0),
  addSuspiciousPattern: z.enum(PATTERN_TYPES).default('NONE'),
  seed: z
    .union([z.string().trim().min(1).max(64), z.number()])
    .transform((val) => String(val))
    .optional(),
  autoAnalyze: z.boolean().optional().default(false),
  customAccount: z
    .object({
      bank: z.enum(BANKS),
      accountType: z.enum(VISIBLE_ACCOUNT_TYPES).default('Individual'),
      openDaysAgo: z.coerce.number().int().min(1).max(3650).optional(),
    })
    .nullish(),
  customTransaction: z
    .object({
      fromAccount: z.string().trim().min(3),
      toAccount: z.string().trim().min(3),
      amount: z.coerce.number().positive(),
      channel: z.enum(CHANNELS).optional(),
      dayOffset: z.coerce.number().int().min(1).max(90).optional(),
    })
    .nullish(),
});

export async function appendToDataset(req, res, next) {
  try {
    const { autoAnalyze, ...appendOptions } = req.body;
    const result = await appendDataToDataset(req.params.id, appendOptions);

    let updatedRun = result.datasetRun;
    if (autoAnalyze) {
      const pipelineResult = await runFullAnalysisPipeline(req.params.id);
      updatedRun = (await getDatasetById(req.params.id)) || pipelineResult.datasetRun || updatedRun;
    }

    return res.status(200).json({
      success: true,
      message: `Added ${result.addedSummary.accountsAdded} account(s) and ${result.addedSummary.transactionsAdded} transaction(s) to "${updatedRun.name}"${autoAnalyze ? ' and completed analysis' : ''}.`,
      added: result.addedSummary,
      data: updatedRun,
    });
  } catch (err) {
    return next(err);
  }
}

export async function generateDataset(req, res, next) {
  try {
    const dataset = await createAndPersistDataset(req.body);
    return res.status(201).json({
      success: true,
      message: 'Synthetic dataset generated and stored successfully.',
      data: dataset,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getDatasets(req, res, next) {
  try {
    const datasets = await listDatasets();
    return res.status(200).json({
      success: true,
      count: datasets.length,
      data: datasets,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getDatasetDetails(req, res, next) {
  try {
    const dataset = await getDatasetById(req.params.id);
    if (!dataset) {
      return next(new AppError('Dataset run not found.', 404));
    }

    const [sampleAccounts, sampleTransactions] = await Promise.all([
      Account.find({ datasetId: dataset._id })
        .sort({ accountId: 1 })
        .limit(8)
        .lean(),
      Transaction.find({ datasetId: dataset._id })
        .sort({ timestamp: 1 })
        .limit(8)
        .lean(),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        ...dataset,
        sampleAccounts,
        sampleTransactions,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function removeDataset(req, res, next) {
  try {
    const deleted = await deleteDatasetById(req.params.id);
    if (!deleted) {
      return next(new AppError('Dataset run not found.', 404));
    }
    return res.status(200).json({
      success: true,
      message: `Dataset "${deleted.name}" and its related records were deleted.`,
      data: { id: deleted._id },
    });
  } catch (err) {
    return next(err);
  }
}
