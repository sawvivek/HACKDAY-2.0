import Evaluation from '../models/Evaluation.js';
import { AppError } from '../middleware/errorHandler.js';
import { resolveDataset } from '../utils/datasetResolver.js';

async function loadEvaluationForDataset(datasetIdQuery) {
  const dataset = await resolveDataset(datasetIdQuery);
  const evaluation = await Evaluation.findOne({ datasetId: dataset._id })
    .select('-__v')
    .lean();

  if (!evaluation) {
    throw new AppError(
      'Evaluation metrics are not available yet. Run POST /api/analysis/run first.',
      404
    );
  }
  return { dataset, evaluation };
}

export async function getEvaluationMetrics(req, res, next) {
  try {
    const { dataset, evaluation } = await loadEvaluationForDataset(
      req.query.datasetId
    );
    return res.status(200).json({
      success: true,
      datasetId: dataset._id,
      data: evaluation,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getBaselineComparison(req, res, next) {
  try {
    const { dataset, evaluation } = await loadEvaluationForDataset(
      req.query.datasetId
    );
    return res.status(200).json({
      success: true,
      datasetId: dataset._id,
      data: {
        baseline: evaluation.baseline,
        proposed: evaluation.proposed,
        disclaimer: evaluation.disclaimer,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getAblationComparison(req, res, next) {
  try {
    const { dataset, evaluation } = await loadEvaluationForDataset(
      req.query.datasetId
    );
    return res.status(200).json({
      success: true,
      datasetId: dataset._id,
      data: {
        ablation: evaluation.ablation,
        proposed: evaluation.proposed,
        disclaimer: evaluation.disclaimer,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getThresholdSweep(req, res, next) {
  try {
    const { dataset, evaluation } = await loadEvaluationForDataset(
      req.query.datasetId
    );
    return res.status(200).json({
      success: true,
      datasetId: dataset._id,
      data: {
        thresholdUsed: evaluation.thresholdUsed,
        thresholdSweep: evaluation.thresholdSweep,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getPatternAndHubEvaluation(req, res, next) {
  try {
    const { dataset, evaluation } = await loadEvaluationForDataset(
      req.query.datasetId
    );
    return res.status(200).json({
      success: true,
      datasetId: dataset._id,
      data: {
        patternWiseEvaluation: evaluation.patternWiseEvaluation,
        legitimateHubAnalysis: evaluation.legitimateHubAnalysis,
        disclaimer: evaluation.disclaimer,
      },
    });
  } catch (err) {
    return next(err);
  }
}
