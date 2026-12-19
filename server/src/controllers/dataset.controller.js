import { z } from 'zod';
import Account from '../models/Account.js';
import Transaction from '../models/Transaction.js';
import {
  createAndPersistDataset,
  deleteDatasetById,
  getDatasetById,
  listDatasets,
} from '../services/dataGenerator.service.js';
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
