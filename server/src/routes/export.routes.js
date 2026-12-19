import { Router } from 'express';
import {
  exportAccountsCsv,
  exportFeaturesCsv,
  exportTransactionsCsv,
} from '../controllers/export.controller.js';

const router = Router();

router.get('/accounts', exportAccountsCsv);
router.get('/transactions', exportTransactionsCsv);
router.get('/features', exportFeaturesCsv);

export default router;
