import { Router } from 'express';
import {
  getNetworkGraph,
  listFeatures,
  queryTimeRespectingPaths,
  runFeatureExtraction,
} from '../controllers/analysis.controller.js';

const router = Router();

router.post('/features/run', runFeatureExtraction);
router.post('/run', runFeatureExtraction);
router.get('/features', listFeatures);
router.get('/network', getNetworkGraph);
router.get('/paths', queryTimeRespectingPaths);

export default router;
