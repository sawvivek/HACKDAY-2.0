import { Router } from 'express';
import {
  getAblationComparison,
  getBaselineComparison,
  getEvaluationMetrics,
  getPatternAndHubEvaluation,
  getThresholdSweep,
} from '../controllers/evaluation.controller.js';

const router = Router();

router.get('/metrics', getEvaluationMetrics);
router.get('/baseline', getBaselineComparison);
router.get('/ablation', getAblationComparison);
router.get('/thresholds', getThresholdSweep);
router.get('/patterns', getPatternAndHubEvaluation);

export default router;
