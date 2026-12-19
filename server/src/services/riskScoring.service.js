import Prediction from '../models/Prediction.js';

export const DEFAULT_SCORING_WEIGHTS = {
  fastPassThrough: 30,
  fanInFanOut: 20,
  circularFlow: 15,
  layeringChain: 15,
  newAccount: 10,
  crossBankHopping: 5,
  structuring: 5,
  dormantSuddenBurst: 25,
  confirmedPatternParticipation: 20,
  rapidHubRoleBonus: 15,
};

export const DEFAULT_LEGITIMACY_WEIGHTS = {
  establishedHistoryFull: 12,
  establishedHistoryPartial: 6,
  slowSettlementBehavior: 25,
  stableRepeatCounterparties: 12,
  predictablePayrollActivity: 20,
  predictableMerchantGateway: 15,
};

function clampScore(val) {
  return Math.max(0, Math.min(100, Math.round(val)));
}

export function getRiskBand(score) {
  if (score >= 70) return 'High';
  if (score >= 40) return 'Medium';
  return 'Low';
}

/**
 * Computes explainable risk score (0-100), risk band, dynamic reason codes,
 * legitimacy adjustment breakdown, and supporting transaction IDs for all accounts.
 */
export function scoreAccounts({
  features,
  detectionResult,
  options = {},
}) {
  const weights = {
    ...DEFAULT_SCORING_WEIGHTS,
    ...(options.weights || {}),
  };
  const legitWeights = {
    ...DEFAULT_LEGITIMACY_WEIGHTS,
    ...(options.legitimacyWeights || {}),
  };
  const disableDwellAndLegitimacy = Boolean(options.disableDwellAndLegitimacy);
  const reviewThreshold = Number(options.reviewThreshold ?? 40);

  const accountFindingsMap = detectionResult?.accountFindingsMap || new Map();
  const predictions = [];

  for (const feat of features) {
    const accountId = feat.accountId;
    const gf = feat.graphFeatures;
    const ff = feat.financialFeatures;
    const tf = feat.timingFeatures;
    const nf = feat.networkFeatures;
    const ah = feat.accountHistoryFeatures;

    const patternEntry = accountFindingsMap.get(accountId);
    const detectedPatterns = patternEntry
      ? Array.from(patternEntry.patterns).sort()
      : [];
    const findings = patternEntry ? patternEntry.findings : [];
    const supportingTransactionIds = patternEntry
      ? Array.from(patternEntry.supportingTransactionIds).slice(0, 150)
      : [];

    const reasonCodes = [];
    const signalPoints = {};

    // 1. Fast pass-through (up to 30 pts)
    let passThroughPts = 0;
    if (disableDwellAndLegitimacy) {
      // Ablation: checks raw pass-through volume without dwell-time speed check
      if (ff.passThroughRatio >= 0.65 && ff.totalIncomingAmount >= 3000) {
        passThroughPts = weights.fastPassThrough;
      }
    } else if (
      ff.passThroughRatio >= 0.65 &&
      ff.totalIncomingAmount >= 2500 &&
      (tf.fastForwardingRatio >= 0.5 ||
        (tf.estimatedMedianDwellHours !== null &&
          tf.estimatedMedianDwellHours <= 6))
    ) {
      passThroughPts = weights.fastPassThrough;
      reasonCodes.push({
        code: 'R1',
        signal: 'FAST_PASS_THROUGH',
        description: `Forwarded ${Math.round(ff.passThroughRatio * 100)}% of incoming volume rapidly (estimated median dwell ${tf.estimatedMedianDwellHours ?? 'N/A'}h, fast-forwarding ratio ${Math.round(tf.fastForwardingRatio * 100)}%).`,
        points: passThroughPts,
      });
    } else if (
      tf.fastForwardingRatio >= 0.6 &&
      ff.passThroughRatio >= 0.45 &&
      ff.totalIncomingAmount >= 2500
    ) {
      passThroughPts = Math.round(weights.fastPassThrough * 0.5);
      reasonCodes.push({
        code: 'R1',
        signal: 'FAST_PASS_THROUGH',
        description: `Rapid forwarding observed on ${Math.round(tf.fastForwardingRatio * 100)}% of matched outflows.`,
        points: passThroughPts,
      });
    }
    signalPoints.fastPassThrough = passThroughPts;

    // 2. Fan-in / Fan-out (up to 20 pts)
    let fanInPts = 0;
    if (detectedPatterns.includes('FAN_IN_FAN_OUT')) {
      fanInPts = weights.fanInFanOut;
      reasonCodes.push({
        code: 'R2',
        signal: 'FAN_IN_FAN_OUT',
        description: `Linked to rapid fan-in/fan-out aggregation (${gf.uniqueIncomingCounterparties} incoming counterparties across ${nf.distinctBanksInvolved} banks).`,
        points: fanInPts,
      });
    } else if (
      disableDwellAndLegitimacy &&
      gf.uniqueIncomingCounterparties >= 5 &&
      gf.uniqueOutgoingCounterparties <= 4 &&
      ff.passThroughRatio >= 0.65
    ) {
      fanInPts = weights.fanInFanOut;
    }
    signalPoints.fanInFanOut = fanInPts;

    // 3. Circular-flow involvement (up to 15 pts)
    let circularPts = 0;
    if (detectedPatterns.includes('CIRCULAR_FLOW')) {
      circularPts = weights.circularFlow;
      reasonCodes.push({
        code: 'R3',
        signal: 'CIRCULAR_FLOW',
        description: `Participated in time-ordered circular transaction flow across ${nf.distinctBanksInvolved} banks.`,
        points: circularPts,
      });
    } else if (disableDwellAndLegitimacy && nf.cycleMembershipCount > 0) {
      circularPts = weights.circularFlow;
    }
    signalPoints.circularFlow = circularPts;

    // 4. Layering-chain involvement (up to 15 pts)
    let layeringPts = 0;
    if (detectedPatterns.includes('LAYERING_CHAIN')) {
      layeringPts = weights.layeringChain;
      reasonCodes.push({
        code: 'R5',
        signal: 'LAYERING_CHAIN',
        description: `Participated in a time-ordered multi-hop cross-bank layering chain (${nf.distinctBanksInvolved} banks involved).`,
        points: layeringPts,
      });
    }
    signalPoints.layeringChain = layeringPts;

    // 5. New account / Dormant sudden burst (R4)
    let newAccountPts = 0;
    let dormantPts = 0;
    const hasHighRiskVelocity =
      detectedPatterns.length > 0 ||
      (nf.crossBankTransactionRatio >= 0.6 && ff.totalIncomingAmount + ff.totalOutgoingAmount >= 5000);

    if (ah.accountAgeDays <= 75 && hasHighRiskVelocity) {
      newAccountPts = weights.newAccount;
      reasonCodes.push({
        code: 'R4',
        signal: 'NEW_ACCOUNT_ACTIVITY',
        description: `Recently opened account (${ah.accountAgeDays} days old) exhibited elevated cross-bank transaction activity.`,
        points: newAccountPts,
      });
    }

    if (detectedPatterns.includes('DORMANT_ACTIVE')) {
      dormantPts = weights.dormantSuddenBurst;
      reasonCodes.push({
        code: 'R4',
        signal: 'DORMANT_SUDDEN_BURST',
        description: `Aged account (${ah.accountAgeDays} days old) transitioned from early inactivity (${ah.earlyPeriodTxns} txns) to sudden late-period high-value forwarding (${ah.latePeriodTxns} txns).`,
        points: dormantPts,
      });
    }
    signalPoints.newAccount = newAccountPts;
    signalPoints.dormantSuddenBurst = dormantPts;

    // 6. Cross-bank hopping (up to 5 pts)
    let crossBankPts = 0;
    if (
      detectedPatterns.includes('CROSS_BANK_HOPPING') ||
      (nf.crossBankTransactionRatio >= 0.75 &&
        nf.distinctBanksInvolved >= 3 &&
        (detectedPatterns.length > 0 || ff.totalIncomingAmount + ff.totalOutgoingAmount >= 10000))
    ) {
      crossBankPts = weights.crossBankHopping;
      reasonCodes.push({
        code: 'R7',
        signal: 'CROSS_BANK_HOPPING',
        description: `Cross-bank transaction ratio of ${Math.round(nf.crossBankTransactionRatio * 100)}% spanning ${nf.distinctBanksInvolved} distinct banks.`,
        points: crossBankPts,
      });
    }
    signalPoints.crossBankHopping = crossBankPts;

    // 7. Structuring-like activity (up to 5 pts)
    let structuringPts = 0;
    if (
      detectedPatterns.includes('STRUCTURING') ||
      ff.structuringNearThresholdCount >= 2
    ) {
      structuringPts = weights.structuring;
      reasonCodes.push({
        code: 'R6',
        signal: 'STRUCTURING',
        description: `Identified ${ff.structuringNearThresholdCount} threshold-adjacent transfer(s) clustered in short windows.`,
        points: structuringPts,
      });
    }
    signalPoints.structuring = structuringPts;

    // 8. Pattern corroboration & primary hub elevation (only when independent detectors confirmed pattern)
    let patternCorroborationPts = 0;
    let hubRolePts = 0;
    if (findings.length > 0) {
      const maxConf = Math.max(...findings.map((f) => f.confidenceIndicator || 0.6));
      patternCorroborationPts = Math.round(
        weights.confirmedPatternParticipation * maxConf
      );
      const isPrimaryHub = findings.some((f) => f.primaryAccountId === accountId);
      if (isPrimaryHub && passThroughPts >= 15) {
        hubRolePts = weights.rapidHubRoleBonus;
      }
    }
    signalPoints.confirmedPatternParticipation = patternCorroborationPts;
    signalPoints.rapidHubRoleBonus = hubRolePts;

    const rawSignalPoints = Object.values(signalPoints).reduce((s, v) => s + v, 0);

    // Legitimate behavior adjustments (never exempts merchant accounts blindly)
    let legitimacyAdjustment = 0;
    const legitimacyFactors = [];

    if (!disableDwellAndLegitimacy) {
      if (ah.accountAgeDays >= 365 && !ah.suddenActivityAfterInactivity) {
        legitimacyAdjustment -= legitWeights.establishedHistoryFull;
        legitimacyFactors.push(
          `Established account tenure (${ah.accountAgeDays} days) without dormant wake-up spike (-${legitWeights.establishedHistoryFull})`
        );
      } else if (ah.accountAgeDays >= 180 && !ah.suddenActivityAfterInactivity) {
        legitimacyAdjustment -= legitWeights.establishedHistoryPartial;
        legitimacyFactors.push(
          `Moderate account history (${ah.accountAgeDays} days) (-${legitWeights.establishedHistoryPartial})`
        );
      }

      if (
        tf.estimatedMedianDwellHours !== null &&
        tf.estimatedMedianDwellHours >= 18 &&
        tf.fastForwardingRatio <= 0.25
      ) {
        legitimacyAdjustment -= legitWeights.slowSettlementBehavior;
        legitimacyFactors.push(
          `Slow batch settlement cadence (estimated median dwell ${tf.estimatedMedianDwellHours}h, fast forwarding ${Math.round(tf.fastForwardingRatio * 100)}%) (-${legitWeights.slowSettlementBehavior})`
        );
      }

      if (
        nf.repeatCounterpartyRatio >= 0.2 &&
        gf.uniqueIncomingCounterparties >= 8
      ) {
        legitimacyAdjustment -= legitWeights.stableRepeatCounterparties;
        legitimacyFactors.push(
          `Stable repeat customer base (${Math.round(nf.repeatCounterpartyRatio * 100)}% repeat counterparties across ${gf.uniqueIncomingCounterparties} inflows) (-${legitWeights.stableRepeatCounterparties})`
        );
      }

      if (
        feat.accountType === 'Payroll' &&
        tf.fastForwardingRatio <= 0.25 &&
        ff.amountRegularity >= 0.45 &&
        gf.uniqueIncomingCounterparties <= 3
      ) {
        legitimacyAdjustment -= legitWeights.predictablePayrollActivity;
        legitimacyFactors.push(
          `Predictable payroll disbursement behavior (regularity ${ff.amountRegularity}, slow/scheduled payouts) (-${legitWeights.predictablePayrollActivity})`
        );
      }

      if (
        ['Merchant', 'Gateway', 'Utility'].includes(feat.accountType) &&
        tf.fastForwardingRatio <= 0.25 &&
        ff.avgIncomingAmount > 0 &&
        ff.avgIncomingAmount <= 800
      ) {
        legitimacyAdjustment -= legitWeights.predictableMerchantGateway;
        legitimacyFactors.push(
          `Predictable retail/settlement ticket profile (avg inflow $${ff.avgIncomingAmount}, non-urgent settlement) (-${legitWeights.predictableMerchantGateway})`
        );
      }
    }

    const riskScore = clampScore(rawSignalPoints + legitimacyAdjustment);
    const riskBand = getRiskBand(riskScore);

    predictions.push({
      accountId,
      bank: feat.bank,
      accountType: feat.accountType,
      riskScore,
      riskBand,
      flaggedForReview: riskScore >= reviewThreshold,
      clusterId: null,
      reasonCodes,
      detectedPatterns,
      supportingTransactionIds,
      legitimacyFactors,
      scoreBreakdown: {
        rawSignalPoints,
        legitimacyAdjustment,
        signals: signalPoints,
      },
      featureSummary: {
        inDegree: gf.inDegree,
        outDegree: gf.outDegree,
        totalIncomingAmount: ff.totalIncomingAmount,
        totalOutgoingAmount: ff.totalOutgoingAmount,
        passThroughRatio: ff.passThroughRatio,
        estimatedMedianDwellHours: tf.estimatedMedianDwellHours,
        fastForwardingRatio: tf.fastForwardingRatio,
        crossBankTransactionRatio: nf.crossBankTransactionRatio,
        distinctBanksInvolved: nf.distinctBanksInvolved,
        accountAgeDays: ah.accountAgeDays,
      },
    });
  }

  return predictions;
}

export async function persistPredictions(datasetId, predictions) {
  await Prediction.deleteMany({ datasetId });
  const docs = predictions.map((p) => ({ ...p, datasetId }));
  const chunkSize = 1000;
  for (let i = 0; i < docs.length; i += chunkSize) {
    await Prediction.insertMany(docs.slice(i, i + chunkSize), { ordered: true });
  }
  return docs;
}
