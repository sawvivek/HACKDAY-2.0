import { Router } from 'express';
import {
  getTransactionDetails,
  listTransactions,
} from '../controllers/transaction.controller.js';

const router = Router();

router.get('/', listTransactions);
router.get('/:transactionId', getTransactionDetails);

export default router;
