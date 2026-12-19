import { Router } from 'express';
import {
  getClusterDetails,
  getDashboardSummary,
  getDetailedAccountAnalysis,
  getNetworkGraph,
  listClusters,
  listFeatures,
  listPredictions,
  queryTimeRespectingPaths,
  runFeatureExtraction,
  runFullAnalysis,
} from '../controllers/analysis.controller.js';

const router = Router();

router.post('/run', runFullAnalysis);
router.post('/features/run', runFeatureExtraction);
router.get('/summary', getDashboardSummary);
router.get('/predictions', listPredictions);
router.get('/clusters', listClusters);
router.get('/clusters/:clusterId', getClusterDetails);
router.get('/account/:accountId', getDetailedAccountAnalysis);
router.get('/features', listFeatures);
router.get('/network', getNetworkGraph);
router.get('/paths', queryTimeRespectingPaths);

export default router;
