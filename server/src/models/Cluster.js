import mongoose from 'mongoose';

const clusterMemberSummarySchema = new mongoose.Schema(
  {
    accountId: { type: String, required: true },
    bank: { type: String, required: true },
    accountType: { type: String, required: true },
    riskScore: { type: Number, required: true },
    riskBand: { type: String, required: true },
  },
  { _id: false }
);

const clusterSchema = new mongoose.Schema({
  datasetId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'DatasetRun',
    required: true,
    index: true,
  },
  clusterId: {
    type: String,
    required: true,
    trim: true,
  },
  accountIds: {
    type: [String],
    default: [],
  },
  accountCount: {
    type: Number,
    required: true,
  },
  banksInvolved: {
    type: [String],
    default: [],
  },
  bankCount: {
    type: Number,
    required: true,
  },
  bankDistribution: {
    type: Map,
    of: Number,
    default: {},
  },
  transactionCount: {
    type: Number,
    required: true,
  },
  totalAmount: {
    type: Number,
    required: true,
  },
  highestRiskAccounts: {
    type: [clusterMemberSummarySchema],
    default: [],
  },
  maxRiskScore: {
    type: Number,
    required: true,
  },
  avgRiskScore: {
    type: Number,
    required: true,
  },
  detectedPatterns: {
    type: [String],
    default: [],
  },
  entryAccounts: {
    type: [String],
    default: [],
  },
  exitAccounts: {
    type: [String],
    default: [],
  },
  supportingTransactionIds: {
    type: [String],
    default: [],
  },
  description: {
    type: String,
    default: '',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

clusterSchema.index({ datasetId: 1, clusterId: 1 }, { unique: true });
clusterSchema.index({ datasetId: 1, maxRiskScore: -1 });

const Cluster = mongoose.model('Cluster', clusterSchema);
export default Cluster;
