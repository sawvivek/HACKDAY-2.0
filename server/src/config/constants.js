export const BANKS = [
  'Bank Alpha',
  'Bank Beta',
  'Bank Gamma',
  'Bank Delta',
  'Bank Epsilon',
];

// Visible account types known to the bank at onboarding (never leaks ground-truth Mule/Kingpin labels)
export const VISIBLE_ACCOUNT_TYPES = [
  'Individual',
  'Merchant',
  'Payroll',
  'Utility',
  'Gateway',
];

// Ground-truth archetypes used solely during synthetic data generation & evaluation
export const GROUND_TRUTH_ROLES = [
  'Individual',
  'Merchant',
  'Payroll',
  'Utility',
  'Gateway',
  'Mule',
  'Kingpin',
];

export const CHANNELS = ['ACH', 'WIRE', 'UPI', 'CARD', 'IMPS', 'INTERNAL'];

export const PATTERN_TYPES = [
  'NONE',
  'FAN_IN_FAN_OUT',
  'LAYERING_CHAIN',
  'CIRCULAR_FLOW',
  'STRUCTURING',
  'DORMANT_ACTIVE',
  'CROSS_BANK_HOPPING',
];

export const HARD_LEGITIMATE_TYPES = [
  'NONE',
  'SLOW_MERCHANT',
  'SCHEDULED_PAYROLL',
  'CONCENTRATED_GATEWAY',
  'FRIENDS_FAMILY_CYCLE',
  'SEASONAL_MERCHANT',
];

export const DEFAULT_DATASET_CONFIG = {
  accountCount: 800,
  transactionCount: 10000,
  simulationDays: 30,
  seed: 'netragraph-2026',
  structuringThreshold: 10000,
  simulationStartDate: '2026-01-01T00:00:00.000Z',
};
