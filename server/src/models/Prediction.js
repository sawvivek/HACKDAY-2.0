import mongoose from 'mongoose';
import { BANKS, VISIBLE_ACCOUNT_TYPES } from '../config/constants.js';

const reasonCodeSchema = new mongoose.Schema(
  {
    code: { type: String, required: true },
    signal: { type: String, required: true },
    description: { type: String, required: true },
    points: { type: Number, required: true },
  },
  { _id: false }
);

const predictionSchema = new mongoose.Schema({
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
  riskScore: {
    type: Number,
    required: true,
    min: 0,
    max: 100,
  },
  riskBand: {
    type: String,
    enum: ['Low', 'Medium', 'High'],
    required: true,
    index: true,
  },
  flaggedForReview: {
    type: Boolean,
    required: true,
    default: false,
    index: true,
  },
  clusterId: {
    type: String,
    default: null,
    index: true,
  },
  reasonCodes: {
    type: [reasonCodeSchema],
    default: [],
  },
  detectedPatterns: {
    type: [String],
    default: [],
  },
  supportingTransactionIds: {
    type: [String],
    default: [],
  },
  legitimacyFactors: {
    type: [String],
    default: [],
  },
  scoreBreakdown: {
    rawSignalPoints: { type: Number, default: 0 },
    legitimacyAdjustment: { type: Number, default: 0 },
    signals: { type: Map, of: Number, default: {} },
  },
  featureSummary: {
    inDegree: { type: Number, default: 0 },
    outDegree: { type: Number, default: 0 },
    totalIncomingAmount: { type: Number, default: 0 },
    totalOutgoingAmount: { type: Number, default: 0 },
    passThroughRatio: { type: Number, default: 0 },
    estimatedMedianDwellHours: { type: Number, default: null },
    fastForwardingRatio: { type: Number, default: 0 },
    crossBankTransactionRatio: { type: Number, default: 0 },
    distinctBanksInvolved: { type: Number, default: 0 },
    accountAgeDays: { type: Number, default: 0 },
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

predictionSchema.index({ datasetId: 1, accountId: 1 }, { unique: true });
predictionSchema.index({ datasetId: 1, riskScore: -1 });
predictionSchema.index({ datasetId: 1, riskBand: 1, bank: 1 });
predictionSchema.index({ datasetId: 1, flaggedForReview: 1, riskScore: -1 });

const Prediction = mongoose.model('Prediction', predictionSchema);
export default Prediction;
