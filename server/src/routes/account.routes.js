import { Router } from 'express';
import {
  getAccountDetails,
  getAccountNetwork,
  getAccountTransactions,
  listAccounts,
} from '../controllers/account.controller.js';

const router = Router();

router.get('/', listAccounts);
router.get('/:accountId', getAccountDetails);
router.get('/:accountId/transactions', getAccountTransactions);
router.get('/:accountId/network', getAccountNetwork);

export default router;
