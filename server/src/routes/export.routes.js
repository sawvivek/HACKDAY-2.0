import { Router } from 'express';
import {
  exportAccountsCsv,
  exportEvaluationCsv,
  exportFeaturesCsv,
  exportPredictionsCsv,
  exportTransactionsCsv,
} from '../controllers/export.controller.js';

const router = Router();

router.get('/accounts', exportAccountsCsv);
router.get('/transactions', exportTransactionsCsv);
router.get('/features', exportFeaturesCsv);
router.get('/predictions', exportPredictionsCsv);
router.get('/evaluation', exportEvaluationCsv);

export default router;
