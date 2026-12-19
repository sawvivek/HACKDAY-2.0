import mongoose from 'mongoose';
import { BANKS, VISIBLE_ACCOUNT_TYPES } from '../config/constants.js';

const featureSchema = new mongoose.Schema({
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
  graphFeatures: {
    inDegree: { type: Number, required: true },
    outDegree: { type: Number, required: true },
    totalDegree: { type: Number, required: true },
    uniqueIncomingCounterparties: { type: Number, required: true },
    uniqueOutgoingCounterparties: { type: Number, required: true },
    totalUniqueCounterparties: { type: Number, required: true },
    betweennessCentrality: { type: Number, required: true },
    pageRank: { type: Number, required: true },
    connectedComponentId: { type: String, required: true },
    componentSize: { type: Number, required: true },
  },
  financialFeatures: {
    totalIncomingAmount: { type: Number, required: true },
    totalOutgoingAmount: { type: Number, required: true },
    netFlow: { type: Number, required: true },
    inflowOutflowRatio: { type: Number, required: true },
    passThroughRatio: { type: Number, required: true },
    avgIncomingAmount: { type: Number, required: true },
    avgOutgoingAmount: { type: Number, required: true },
    amountStdDev: { type: Number, required: true },
    amountRegularity: { type: Number, required: true },
    incomingCount: { type: Number, required: true },
    outgoingCount: { type: Number, required: true },
    structuringNearThresholdCount: { type: Number, required: true },
  },
  timingFeatures: {
    estimatedMedianDwellHours: { type: Number, default: null },
    estimatedAvgDwellHours: { type: Number, default: null },
    matchedFlowCount: { type: Number, required: true },
    fastForwardingRatio: { type: Number, required: true },
    dwellEstimationMethod: { type: String, required: true },
    burstiness: { type: Number, required: true },
    shortWindowTxnsCount: { type: Number, required: true },
    avgGapInToOutHours: { type: Number, default: null },
    activeDays: { type: Number, required: true },
  },
  networkFeatures: {
    crossBankTransactionRatio: { type: Number, required: true },
    distinctBanksInvolved: { type: Number, required: true },
    counterpartyDiversity: { type: Number, required: true },
    repeatCounterpartyRatio: { type: Number, required: true },
    cycleMembershipCount: { type: Number, required: true },
    timeRespectingPathParticipation: { type: Number, required: true },
  },
  accountHistoryFeatures: {
    accountAgeDays: { type: Number, required: true },
    daysActive: { type: Number, required: true },
    daysSinceLastActivity: { type: Number, required: true },
    earlyPeriodTxns: { type: Number, required: true },
    latePeriodTxns: { type: Number, required: true },
    lateBurstRatio: { type: Number, required: true },
    suddenActivityAfterInactivity: { type: Boolean, required: true },
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

featureSchema.index({ datasetId: 1, accountId: 1 }, { unique: true });
featureSchema.index({ datasetId: 1, 'graphFeatures.totalDegree': -1 });
featureSchema.index({ datasetId: 1, bank: 1, accountType: 1 });

const Feature = mongoose.model('Feature', featureSchema);
export default Feature;
