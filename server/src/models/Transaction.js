import mongoose from 'mongoose';
import { BANKS, CHANNELS } from '../config/constants.js';

const transactionSchema = new mongoose.Schema({
  datasetId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'DatasetRun',
    required: true,
    index: true,
  },
  transactionId: {
    type: String,
    required: true,
    trim: true,
  },
  timestamp: {
    type: Date,
    required: true,
  },
  fromAccount: {
    type: String,
    required: true,
    trim: true,
  },
  toAccount: {
    type: String,
    required: true,
    trim: true,
  },
  amount: {
    type: Number,
    required: true,
    min: [0.01, 'Transaction amount must be positive'],
  },
  channel: {
    type: String,
    enum: CHANNELS,
    required: true,
  },
  fromBank: {
    type: String,
    enum: BANKS,
    required: true,
  },
  toBank: {
    type: String,
    enum: BANKS,
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

transactionSchema.index({ datasetId: 1, transactionId: 1 }, { unique: true });
transactionSchema.index({ datasetId: 1, timestamp: 1 });
transactionSchema.index({ datasetId: 1, fromAccount: 1, timestamp: 1 });
transactionSchema.index({ datasetId: 1, toAccount: 1, timestamp: 1 });

const Transaction = mongoose.model('Transaction', transactionSchema);
export default Transaction;
