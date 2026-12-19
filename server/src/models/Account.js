import mongoose from 'mongoose';
import { BANKS, VISIBLE_ACCOUNT_TYPES } from '../config/constants.js';

const accountSchema = new mongoose.Schema({
  datasetId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'DatasetRun',
    required: true,
    index: true,
  },
  accountId: {
    type: String,
    required: true,
    trim: true,
  },
  bank: {
    type: String,
    enum: BANKS,
    required: true,
  },
  accountType: {
    type: String,
    enum: VISIBLE_ACCOUNT_TYPES,
    required: true,
  },
  openDate: {
    type: Date,
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

accountSchema.index({ datasetId: 1, accountId: 1 }, { unique: true });
accountSchema.index({ datasetId: 1, bank: 1, accountType: 1 });

const Account = mongoose.model('Account', accountSchema);
export default Account;
