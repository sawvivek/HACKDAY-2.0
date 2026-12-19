import mongoose from 'mongoose';
import {
  GROUND_TRUTH_ROLES,
  HARD_LEGITIMATE_TYPES,
  PATTERN_TYPES,
} from '../config/constants.js';

// Ground-truth labels are strictly isolated from feature & detection engines
// and accessed solely by the evaluation engine (or dataset diagnostics).
const labelSchema = new mongoose.Schema({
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
  isSuspicious: {
    type: Boolean,
    required: true,
    default: false,
  },
  patternId: {
    type: String,
    required: true,
    default: 'NONE',
  },
  patternType: {
    type: String,
    enum: PATTERN_TYPES,
    required: true,
    default: 'NONE',
  },
  accountRole: {
    type: String,
    enum: GROUND_TRUTH_ROLES,
    required: true,
  },
  hardLegitimateType: {
    type: String,
    enum: HARD_LEGITIMATE_TYPES,
    default: 'NONE',
  },
  plantedTransactionIds: {
    type: [String],
    default: [],
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

labelSchema.index({ datasetId: 1, accountId: 1 }, { unique: true });
labelSchema.index({ datasetId: 1, isSuspicious: 1, patternType: 1 });

const Label = mongoose.model('Label', labelSchema);
export default Label;
