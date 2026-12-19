import { Router } from 'express';
import {
  generateDataset,
  generateDatasetSchema,
  getDatasetDetails,
  getDatasets,
  removeDataset,
} from '../controllers/dataset.controller.js';
import { validateRequest } from '../middleware/validateRequest.js';

const router = Router();

router.post('/generate', validateRequest(generateDatasetSchema), generateDataset);
router.get('/', getDatasets);
router.get('/:id', getDatasetDetails);
router.delete('/:id', removeDataset);

export default router;
