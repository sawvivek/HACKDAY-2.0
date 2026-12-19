import mongoose from 'mongoose';
import DatasetRun from '../models/DatasetRun.js';
import { AppError } from '../middleware/errorHandler.js';

/**
 * Resolves a requested datasetId or falls back to the latest DatasetRun.
 */
export async function resolveDataset(datasetId) {
  if (datasetId) {
    if (!mongoose.Types.ObjectId.isValid(datasetId)) {
      throw new AppError('Invalid datasetId format.', 400);
    }
    const found = await DatasetRun.findById(datasetId).lean();
    if (!found) {
      throw new AppError('Dataset run not found.', 404);
    }
    return found;
  }

  const latest = await DatasetRun.findOne().sort({ createdAt: -1 }).lean();
  if (!latest) {
    throw new AppError(
      'No synthetic datasets exist yet. Generate a dataset first via POST /api/datasets/generate.',
      404
    );
  }
  return latest;
}
