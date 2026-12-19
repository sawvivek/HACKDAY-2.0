import mongoose from 'mongoose';

const evaluationSchema = new mongoose.Schema({
  datasetId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'DatasetRun',
    required: true,
    unique: true,
  },
  thresholdUsed: {
    type: Number,
    required: true,
    default: 40,
  },
  proposed: {
    type: mongoose.Schema.Types.Mixed,
    required: true,
  },
  baseline: {
    type: mongoose.Schema.Types.Mixed,
    required: true,
  },
  ablation: {
    type: mongoose.Schema.Types.Mixed,
    required: true,
  },
  thresholdSweep: {
    type: [mongoose.Schema.Types.Mixed],
    default: [],
  },
  patternWiseEvaluation: {
    type: [mongoose.Schema.Types.Mixed],
    default: [],
  },
  legitimateHubAnalysis: {
    type: mongoose.Schema.Types.Mixed,
    required: true,
  },
  disclaimer: {
    type: String,
    default:
      'Evaluation metrics are computed exclusively on synthetic benchmark data and do not guarantee real-world financial crime detection performance.',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

const Evaluation = mongoose.model('Evaluation', evaluationSchema);
export default Evaluation;
