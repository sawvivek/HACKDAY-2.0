import mongoose from 'mongoose';

const patternSummarySchema = new mongoose.Schema(
  {
    patternId: { type: String, required: true },
    patternType: { type: String, required: true },
    accountCount: { type: Number, required: true },
    transactionCount: { type: Number, required: true },
    totalAmount: { type: Number, required: true },
    description: { type: String, default: '' },
  },
  { _id: false }
);

const datasetRunSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  seed: {
    type: String,
    required: true,
    trim: true,
  },
  config: {
    accountCount: { type: Number, required: true },
    transactionCount: { type: Number, required: true },
    simulationDays: { type: Number, required: true },
    structuringThreshold: { type: Number, required: true },
    simulationStartDate: { type: Date, required: true },
    simulationEndDate: { type: Date, required: true },
  },
  counts: {
    accounts: { type: Number, required: true },
    transactions: { type: Number, required: true },
    banks: { type: Number, required: true },
    suspiciousAccounts: { type: Number, required: true },
    suspiciousNetworks: { type: Number, required: true },
    legitimateHubs: { type: Number, required: true },
    hardLegitimateAccounts: { type: Number, required: true },
  },
  bankBreakdown: {
    type: Map,
    of: Number,
    default: {},
  },
  accountTypeBreakdown: {
    type: Map,
    of: Number,
    default: {},
  },
  patternSummary: {
    type: [patternSummarySchema],
    default: [],
  },
  analysisStatus: {
    type: String,
    enum: ['NOT_RUN', 'FEATURES_EXTRACTED', 'RUNNING', 'COMPLETED', 'FAILED'],
    default: 'NOT_RUN',
  },
  lastAnalyzedAt: {
    type: Date,
    default: null,
  },
  createdAt: {
    type: Date,
    default: Date.now,
    index: true,
  },
});

const DatasetRun = mongoose.model('DatasetRun', datasetRunSchema);
export default DatasetRun;
