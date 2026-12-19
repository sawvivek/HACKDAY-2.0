import { HARD_LEGITIMATE_TYPES, PATTERN_TYPES, VISIBLE_ACCOUNT_TYPES } from '../config/constants.js';
import Evaluation from '../models/Evaluation.js';
import Label from '../models/Label.js';
import { scoreAccounts } from './riskScoring.service.js';

function round4(n) {
  return Math.round(n * 10000) / 10000;
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

export function computeBinaryMetrics(flaggedSet, labelList) {
  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;

  for (const lbl of labelList) {
    const predictedPos = flaggedSet.has(lbl.accountId);
    const actualPos = Boolean(lbl.isSuspicious);

    if (predictedPos && actualPos) tp += 1;
    else if (predictedPos && !actualPos) fp += 1;
    else if (!predictedPos && actualPos) fn += 1;
    else tn += 1;
  }

  const precision = tp + fp > 0 ? round4(tp / (tp + fp)) : 0;
  const recall = tp + fn > 0 ? round4(tp / (tp + fn)) : 0;
  const f1Score =
    precision + recall > 0
      ? round4((2 * precision * recall) / (precision + recall))
      : 0;
  const falsePositiveRate = fp + tn > 0 ? round4(fp / (fp + tn)) : 0;
  const accuracy =
    tp + fp + tn + fn > 0
      ? round4((tp + tn) / (tp + fp + tn + fn))
      : 0;

  return {
    tp,
    fp,
    tn,
    fn,
    falsePositives: fp,
    falseNegatives: fn,
    precision,
    recall,
    f1Score,
    falsePositiveRate,
    accuracy,
    confusionMatrix: { tp, fp, tn, fn },
  };
}

function computeRingLevelRecall(flaggedSet, suspiciousLabels) {
  const byPatternId = new Map();
  for (const lbl of suspiciousLabels) {
    if (!byPatternId.has(lbl.patternId)) {
      byPatternId.set(lbl.patternId, []);
    }
    byPatternId.get(lbl.patternId).push(lbl);
  }

  const totalRings = byPatternId.size;
  let ringsWithAnyHit = 0;
  let ringsWithMajorityHit = 0;

  for (const members of byPatternId.values()) {
    const hits = members.filter((m) => flaggedSet.has(m.accountId)).length;
    if (hits >= 1) ringsWithAnyHit += 1;
    if (hits >= Math.ceil(members.length * 0.5)) ringsWithMajorityHit += 1;
  }

  return {
    totalRings,
    ringsDetectedAny: ringsWithAnyHit,
    ringsDetectedMajority: ringsWithMajorityHit,
    ringRecall: totalRings > 0 ? round4(ringsWithAnyHit / totalRings) : 0,
    ringMajorityRecall:
      totalRings > 0 ? round4(ringsWithMajorityHit / totalRings) : 0,
  };
}

/**
 * Pure evaluation computation using isolated ground-truth Labels.
 * Evaluates Experiments A through F strictly from generated & predicted data.
 */
export function evaluateDetections({
  features,
  predictions,
  detectionResult,
  labels,
  options = {},
}) {
  const thresholdUsed = Number(options.reviewThreshold ?? 40);
  const suspiciousLabels = labels.filter((l) => l.isSuspicious);
  const legitimateLabels = labels.filter((l) => !l.isSuspicious);

  const predMap = new Map(predictions.map((p) => [p.accountId, p]));

  // Experiment B: Proposed Detection Method
  const proposedFlagged = new Set(
    predictions
      .filter((p) => p.riskScore >= thresholdUsed)
      .map((p) => p.accountId)
  );
  const proposedMetrics = {
    ...computeBinaryMetrics(proposedFlagged, labels),
    ...computeRingLevelRecall(proposedFlagged, suspiciousLabels),
  };

  // Experiment A: Naive Degree/Volume Baseline
  const baselineDegreeCutoff = Number(options.baselineDegreeCutoff ?? 15);
  const baselineVolumeCutoff = Number(options.baselineVolumeCutoff ?? 15000);
  const baselineFlagged = new Set();

  for (const feat of features) {
    const totalVol =
      feat.financialFeatures.totalIncomingAmount +
      feat.financialFeatures.totalOutgoingAmount;
    if (
      feat.graphFeatures.totalDegree >= baselineDegreeCutoff ||
      totalVol >= baselineVolumeCutoff
    ) {
      baselineFlagged.add(feat.accountId);
    }
  }

  const baselineMetrics = {
    ruleDescription: `Flag if totalDegree >= ${baselineDegreeCutoff} OR totalVolume >= $${baselineVolumeCutoff.toLocaleString()}`,
    ...computeBinaryMetrics(baselineFlagged, labels),
    ...computeRingLevelRecall(baselineFlagged, suspiciousLabels),
  };

  // Experiment C: Ablation (Disable dwell-time speed checks and legitimacy adjustments)
  const ablationPredictions = scoreAccounts({
    features,
    detectionResult,
    options: {
      ...options,
      disableDwellAndLegitimacy: true,
      reviewThreshold: thresholdUsed,
    },
  });
  const ablationFlagged = new Set(
    ablationPredictions
      .filter((p) => p.riskScore >= thresholdUsed)
      .map((p) => p.accountId)
  );
  const ablationMetrics = {
    description:
      'Proposed pipeline with dwell-time speed filtering and legitimacy adjustments disabled',
    ...computeBinaryMetrics(ablationFlagged, labels),
    ...computeRingLevelRecall(ablationFlagged, suspiciousLabels),
    comparisonVsProposed: {
      falsePositiveIncrease:
        ablationFlagged.size > 0
          ? computeBinaryMetrics(ablationFlagged, labels).fp - proposedMetrics.fp
          : 0,
      fprIncrease: round4(
        computeBinaryMetrics(ablationFlagged, labels).falsePositiveRate -
          proposedMetrics.falsePositiveRate
      ),
      precisionDrop: round4(
        proposedMetrics.precision -
          computeBinaryMetrics(ablationFlagged, labels).precision
      ),
    },
  };

  // Experiment D: Threshold Sweep
  const thresholds = [20, 30, 40, 50, 60, 70, 80, 90];
  const thresholdSweep = thresholds.map((t) => {
    const flaggedAtT = new Set(
      predictions.filter((p) => p.riskScore >= t).map((p) => p.accountId)
    );
    const m = computeBinaryMetrics(flaggedAtT, labels);
    return {
      threshold: t,
      flaggedCount: flaggedAtT.size,
      precision: m.precision,
      recall: m.recall,
      f1Score: m.f1Score,
      falsePositives: m.fp,
      falsePositiveRate: m.falsePositiveRate,
      tp: m.tp,
      fn: m.fn,
    };
  });

  // Experiment E: Per-Pattern Evaluation
  const patternWiseEvaluation = PATTERN_TYPES.filter((p) => p !== 'NONE').map(
    (patternType) => {
      const patLabels = suspiciousLabels.filter(
        (l) => l.patternType === patternType
      );
      const detectedAccounts = patLabels.filter((l) =>
        proposedFlagged.has(l.accountId)
      ).length;

      const byNet = new Map();
      for (const l of patLabels) {
        if (!byNet.has(l.patternId)) byNet.set(l.patternId, []);
        byNet.get(l.patternId).push(l);
      }

      let networksDetected = 0;
      for (const members of byNet.values()) {
        if (members.some((m) => proposedFlagged.has(m.accountId))) {
          networksDetected += 1;
        }
      }

      return {
        patternType,
        totalAccounts: patLabels.length,
        detectedAccounts,
        recall:
          patLabels.length > 0
            ? round4(detectedAccounts / patLabels.length)
            : 0,
        networksTotal: byNet.size,
        networksDetected,
        networkRecall:
          byNet.size > 0 ? round4(networksDetected / byNet.size) : 0,
      };
    }
  );

  // Experiment F: Legitimate-Hub & Account-Type False-Positive Breakdown
  const featureByAcc = new Map(features.map((f) => [f.accountId, f]));
  const byAccountType = VISIBLE_ACCOUNT_TYPES.map((accType) => {
    const groupLabels = legitimateLabels.filter((l) => {
      const feat = featureByAcc.get(l.accountId);
      return feat ? feat.accountType === accType : l.accountRole === accType;
    });

    const proposedFPs = groupLabels.filter((l) =>
      proposedFlagged.has(l.accountId)
    ).length;
    const baselineFPs = groupLabels.filter((l) =>
      baselineFlagged.has(l.accountId)
    ).length;
    const ablationFPs = groupLabels.filter((l) =>
      ablationFlagged.has(l.accountId)
    ).length;

    const total = groupLabels.length;
    return {
      accountType: accType,
      totalLegitimateAccounts: total,
      proposedFalsePositives: proposedFPs,
      proposedFpr: total > 0 ? round4(proposedFPs / total) : 0,
      baselineFalsePositives: baselineFPs,
      baselineFpr: total > 0 ? round4(baselineFPs / total) : 0,
      ablationFalsePositives: ablationFPs,
      ablationFpr: total > 0 ? round4(ablationFPs / total) : 0,
    };
  });

  const hardLegitimateBenchmarks = HARD_LEGITIMATE_TYPES.filter(
    (t) => t !== 'NONE'
  ).map((hardType) => {
    const group = legitimateLabels.filter(
      (l) => l.hardLegitimateType === hardType
    );
    const scores = group.map((l) => predMap.get(l.accountId)?.riskScore ?? 0);
    const proposedFPs = group.filter((l) =>
      proposedFlagged.has(l.accountId)
    ).length;
    const baselineFPs = group.filter((l) =>
      baselineFlagged.has(l.accountId)
    ).length;
    const ablationFPs = group.filter((l) =>
      ablationFlagged.has(l.accountId)
    ).length;

    return {
      hardLegitimateType: hardType,
      accountCount: group.length,
      proposedFalsePositives: proposedFPs,
      baselineFalsePositives: baselineFPs,
      ablationFalsePositives: ablationFPs,
      maxProposedScore: scores.length > 0 ? Math.max(...scores) : 0,
      avgProposedScore:
        scores.length > 0
          ? round2(scores.reduce((s, x) => s + x, 0) / scores.length)
          : 0,
    };
  });

  return {
    thresholdUsed,
    proposed: proposedMetrics,
    baseline: baselineMetrics,
    ablation: ablationMetrics,
    thresholdSweep,
    patternWiseEvaluation,
    legitimateHubAnalysis: {
      byAccountType,
      hardLegitimateBenchmarks,
    },
  };
}

/**
 * Loads isolated ground-truth Labels for datasetId, runs Evaluation Experiments A-F,
 * and persists the Evaluation document in MongoDB.
 */
export async function runAndPersistEvaluation({
  datasetId,
  features,
  predictions,
  detectionResult,
  options = {},
}) {
  const labels = await Label.find({ datasetId }).lean();
  if (labels.length === 0) {
    throw new Error(`No ground-truth labels found for datasetId ${datasetId}`);
  }

  const evalResults = evaluateDetections({
    features,
    predictions,
    detectionResult,
    labels,
    options,
  });

  const saved = await Evaluation.findOneAndUpdate(
    { datasetId },
    { $set: { datasetId, ...evalResults, createdAt: new Date() } },
    { upsert: true, new: true }
  ).lean();

  return saved;
}
