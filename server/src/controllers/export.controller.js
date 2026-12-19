import { stringify } from 'csv-stringify/sync';
import Account from '../models/Account.js';
import Evaluation from '../models/Evaluation.js';
import Feature from '../models/Feature.js';
import Prediction from '../models/Prediction.js';
import Transaction from '../models/Transaction.js';
import { AppError } from '../middleware/errorHandler.js';
import { resolveDataset } from '../utils/datasetResolver.js';

function sendCsv(res, filename, rows) {
  const csv = stringify(rows, { header: true });
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return res.status(200).send(csv);
}

export async function exportAccountsCsv(req, res, next) {
  try {
    const dataset = await resolveDataset(req.query.datasetId);
    const accounts = await Account.find({ datasetId: dataset._id })
      .sort({ accountId: 1 })
      .select('accountId bank accountType openDate -_id')
      .lean();

    const rows = accounts.map((a) => ({
      accountId: a.accountId,
      bank: a.bank,
      accountType: a.accountType,
      openDate: new Date(a.openDate).toISOString(),
    }));

    return sendCsv(res, `netragraph-accounts-${dataset.seed}.csv`, rows);
  } catch (err) {
    return next(err);
  }
}

export async function exportTransactionsCsv(req, res, next) {
  try {
    const dataset = await resolveDataset(req.query.datasetId);
    const transactions = await Transaction.find({ datasetId: dataset._id })
      .sort({ timestamp: 1 })
      .select(
        'transactionId timestamp fromAccount toAccount amount channel fromBank toBank -_id'
      )
      .lean();

    const rows = transactions.map((t) => ({
      transactionId: t.transactionId,
      timestamp: new Date(t.timestamp).toISOString(),
      fromAccount: t.fromAccount,
      toAccount: t.toAccount,
      amount: t.amount,
      channel: t.channel,
      fromBank: t.fromBank,
      toBank: t.toBank,
    }));

    return sendCsv(res, `netragraph-transactions-${dataset.seed}.csv`, rows);
  } catch (err) {
    return next(err);
  }
}

export async function exportFeaturesCsv(req, res, next) {
  try {
    const dataset = await resolveDataset(req.query.datasetId);
    const features = await Feature.find({ datasetId: dataset._id })
      .sort({ accountId: 1 })
      .lean();

    if (features.length === 0) {
      return next(
        new AppError(
          'No features extracted for this dataset yet. Run POST /api/analysis/features/run first.',
          404
        )
      );
    }

    const rows = features.map((f) => ({
      accountId: f.accountId,
      bank: f.bank,
      accountType: f.accountType,
      inDegree: f.graphFeatures.inDegree,
      outDegree: f.graphFeatures.outDegree,
      totalDegree: f.graphFeatures.totalDegree,
      uniqueIncomingCounterparties: f.graphFeatures.uniqueIncomingCounterparties,
      uniqueOutgoingCounterparties: f.graphFeatures.uniqueOutgoingCounterparties,
      betweennessCentrality: f.graphFeatures.betweennessCentrality,
      pageRank: f.graphFeatures.pageRank,
      connectedComponentId: f.graphFeatures.connectedComponentId,
      totalIncomingAmount: f.financialFeatures.totalIncomingAmount,
      totalOutgoingAmount: f.financialFeatures.totalOutgoingAmount,
      inflowOutflowRatio: f.financialFeatures.inflowOutflowRatio,
      passThroughRatio: f.financialFeatures.passThroughRatio,
      avgIncomingAmount: f.financialFeatures.avgIncomingAmount,
      avgOutgoingAmount: f.financialFeatures.avgOutgoingAmount,
      amountStdDev: f.financialFeatures.amountStdDev,
      amountRegularity: f.financialFeatures.amountRegularity,
      structuringNearThresholdCount:
        f.financialFeatures.structuringNearThresholdCount,
      estimatedMedianDwellHours:
        f.timingFeatures.estimatedMedianDwellHours ?? '',
      estimatedAvgDwellHours: f.timingFeatures.estimatedAvgDwellHours ?? '',
      fastForwardingRatio: f.timingFeatures.fastForwardingRatio,
      burstiness: f.timingFeatures.burstiness,
      shortWindowTxnsCount: f.timingFeatures.shortWindowTxnsCount,
      activeDays: f.timingFeatures.activeDays,
      crossBankTransactionRatio: f.networkFeatures.crossBankTransactionRatio,
      distinctBanksInvolved: f.networkFeatures.distinctBanksInvolved,
      counterpartyDiversity: f.networkFeatures.counterpartyDiversity,
      repeatCounterpartyRatio: f.networkFeatures.repeatCounterpartyRatio,
      cycleMembershipCount: f.networkFeatures.cycleMembershipCount,
      timeRespectingPathParticipation:
        f.networkFeatures.timeRespectingPathParticipation,
      accountAgeDays: f.accountHistoryFeatures.accountAgeDays,
      daysActive: f.accountHistoryFeatures.daysActive,
      daysSinceLastActivity: f.accountHistoryFeatures.daysSinceLastActivity,
      suddenActivityAfterInactivity:
        f.accountHistoryFeatures.suddenActivityAfterInactivity,
    }));

    return sendCsv(res, `netragraph-features-${dataset.seed}.csv`, rows);
  } catch (err) {
    return next(err);
  }
}

export async function exportPredictionsCsv(req, res, next) {
  try {
    const dataset = await resolveDataset(req.query.datasetId);
    const predictions = await Prediction.find({ datasetId: dataset._id })
      .sort({ riskScore: -1, accountId: 1 })
      .lean();

    if (predictions.length === 0) {
      return next(
        new AppError(
          'No risk predictions available yet. Run POST /api/analysis/run first.',
          404
        )
      );
    }

    const rows = predictions.map((p) => ({
      accountId: p.accountId,
      bank: p.bank,
      accountType: p.accountType,
      riskScore: p.riskScore,
      riskBand: p.riskBand,
      flaggedForReview: p.flaggedForReview,
      clusterId: p.clusterId || '',
      detectedPatterns: (p.detectedPatterns || []).join('|'),
      reasonCodes: (p.reasonCodes || []).map((r) => r.code).join('|'),
      supportingTransactionCount: (p.supportingTransactionIds || []).length,
      passThroughRatio: p.featureSummary?.passThroughRatio ?? '',
      estimatedMedianDwellHours:
        p.featureSummary?.estimatedMedianDwellHours ?? '',
      crossBankTransactionRatio:
        p.featureSummary?.crossBankTransactionRatio ?? '',
    }));

    return sendCsv(res, `netragraph-predictions-${dataset.seed}.csv`, rows);
  } catch (err) {
    return next(err);
  }
}

export async function exportEvaluationCsv(req, res, next) {
  try {
    const dataset = await resolveDataset(req.query.datasetId);
    const evaluation = await Evaluation.findOne({ datasetId: dataset._id }).lean();

    if (!evaluation) {
      return next(
        new AppError(
          'No evaluation results available yet. Run POST /api/analysis/run first.',
          404
        )
      );
    }

    const rows = [
      {
        section: 'METHOD_COMPARISON',
        label: 'Naive Baseline',
        precision: evaluation.baseline.precision,
        recall: evaluation.baseline.recall,
        f1Score: evaluation.baseline.f1Score,
        falsePositives: evaluation.baseline.falsePositives,
        falsePositiveRate: evaluation.baseline.falsePositiveRate,
        ringRecall: evaluation.baseline.ringRecall,
      },
      {
        section: 'METHOD_COMPARISON',
        label: 'Ablation (No Dwell/Legitimacy)',
        precision: evaluation.ablation.precision,
        recall: evaluation.ablation.recall,
        f1Score: evaluation.ablation.f1Score,
        falsePositives: evaluation.ablation.falsePositives,
        falsePositiveRate: evaluation.ablation.falsePositiveRate,
        ringRecall: evaluation.ablation.ringRecall,
      },
      {
        section: 'METHOD_COMPARISON',
        label: 'Proposed NetraGraph',
        precision: evaluation.proposed.precision,
        recall: evaluation.proposed.recall,
        f1Score: evaluation.proposed.f1Score,
        falsePositives: evaluation.proposed.falsePositives,
        falsePositiveRate: evaluation.proposed.falsePositiveRate,
        ringRecall: evaluation.proposed.ringRecall,
      },
      ...evaluation.patternWiseEvaluation.map((pat) => ({
        section: 'PATTERN_RECALL',
        label: pat.patternType,
        precision: '',
        recall: pat.recall,
        f1Score: '',
        falsePositives: '',
        falsePositiveRate: '',
        ringRecall: pat.networkRecall,
      })),
      ...evaluation.legitimateHubAnalysis.byAccountType.map((hub) => ({
        section: 'LEGITIMATE_HUB_FP',
        label: hub.accountType,
        precision: '',
        recall: '',
        f1Score: '',
        falsePositives: hub.proposedFalsePositives,
        falsePositiveRate: hub.proposedFpr,
        ringRecall: '',
      })),
    ];

    return sendCsv(res, `netragraph-evaluation-${dataset.seed}.csv`, rows);
  } catch (err) {
    return next(err);
  }
}
