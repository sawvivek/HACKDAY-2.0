import DatasetRun from '../models/DatasetRun.js';
import Feature from '../models/Feature.js';
import { buildGraphForDataset } from './graphBuilder.service.js';
import { computeFeaturesFromGraph } from './featureEngine.service.js';
import { runPatternDetectors } from './detectionEngine.service.js';
import { persistPredictions, scoreAccounts } from './riskScoring.service.js';
import {
  buildSuspiciousClusters,
  persistClusters,
} from './clusterDetection.service.js';
import { runAndPersistEvaluation } from './evaluation.service.js';

/**
 * Orchestrates the complete NetraGraph backend analytics pipeline for a DatasetRun:
 * Graph Builder -> Feature Engine -> Pattern Detectors -> Risk Scoring -> Cluster Detection -> Evaluation.
 */
export async function runFullAnalysisPipeline(datasetId, options = {}) {
  const datasetRun = await DatasetRun.findById(datasetId);
  if (!datasetRun) {
    throw new Error(`DatasetRun not found for ID: ${datasetId}`);
  }

  datasetRun.analysisStatus = 'RUNNING';
  await datasetRun.save();

  try {
    const graph = await buildGraphForDataset(datasetId);

    const featureOptions = {
      structuringThreshold:
        options.structuringThreshold ?? datasetRun.config.structuringThreshold,
      simulationStartDate: datasetRun.config.simulationStartDate,
      simulationEndDate: datasetRun.config.simulationEndDate,
      simulationDays: datasetRun.config.simulationDays,
      fastWindowHours: options.fastWindowHours ?? 4,
      shortWindowHours: options.shortWindowHours ?? 6,
    };

    const features = computeFeaturesFromGraph(graph, featureOptions);

    // Persist features
    await Feature.deleteMany({ datasetId });
    const featureDocs = features.map((f) => ({ ...f, datasetId }));
    for (let i = 0; i < featureDocs.length; i += 1000) {
      await Feature.insertMany(featureDocs.slice(i, i + 1000), { ordered: true });
    }

    // Run independent pattern detectors (never reading Label collection)
    const detectionResult = runPatternDetectors(graph, features, {
      ...options,
      structuringThreshold: featureOptions.structuringThreshold,
    });

    // Calculate risk scores & dynamic reason codes
    const predictions = scoreAccounts({
      features,
      detectionResult,
      options,
    });

    // Group connected flagged/pattern accounts into clusters (mutates clusterId on predictions)
    const clusters = buildSuspiciousClusters({
      graph,
      predictions,
      detectionResult,
      minClusterSize: options.minClusterSize ?? 2,
    });

    // Persist predictions and clusters
    await Promise.all([
      persistPredictions(datasetId, predictions),
      persistClusters(datasetId, clusters),
    ]);

    // Run Evaluation Engine (exclusively reads isolated Label collection)
    const evaluation = await runAndPersistEvaluation({
      datasetId,
      features,
      predictions,
      detectionResult,
      options,
    });

    datasetRun.analysisStatus = 'COMPLETED';
    datasetRun.lastAnalyzedAt = new Date();
    await datasetRun.save();

    const flaggedCount = predictions.filter((p) => p.flaggedForReview).length;
    const highRiskCount = predictions.filter((p) => p.riskBand === 'High').length;
    const mediumRiskCount = predictions.filter((p) => p.riskBand === 'Medium').length;

    return {
      datasetId,
      analysisStatus: 'COMPLETED',
      accountsAnalyzed: predictions.length,
      flaggedCount,
      highRiskCount,
      mediumRiskCount,
      clustersCount: clusters.length,
      findingsCount: detectionResult.findings.length,
      evaluationSummary: {
        precision: evaluation.proposed.precision,
        recall: evaluation.proposed.recall,
        f1Score: evaluation.proposed.f1Score,
        falsePositives: evaluation.proposed.falsePositives,
        ringRecall: evaluation.proposed.ringRecall,
      },
    };
  } catch (err) {
    datasetRun.analysisStatus = 'FAILED';
    await datasetRun.save();
    throw err;
  }
}
