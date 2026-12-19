import { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Download,
  Loader2,
  Play,
  Sliders,
  Target,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import StatCard from '../components/dashboard/StatCard';
import ConfusionMatrixCard from '../components/evaluation/ConfusionMatrixCard';
import { BaselineComparisonChart } from '../components/dashboard/TransactionChart';
import {
  extractApiError,
  getEvaluationMetrics,
  getExportCsvUrl,
} from '../services/api';

function fmtPct(val) {
  if (val === null || val === undefined) return 'N/A';
  return `${(val * 100).toFixed(1)}%`;
}

const DEFAULT_WEIGHTS = {
  fastPassThrough: 30,
  fanInFanOut: 20,
  circularFlow: 15,
  layeringChain: 15,
  newAccount: 10,
  crossBankHopping: 5,
  structuring: 5,
};

export default function Evaluation({
  selectedDatasetId,
  analysisVersion,
  onRunAnalysis,
  runningAnalysis,
}) {
  const [evaluation, setEvaluation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [showTuning, setShowTuning] = useState(false);
  const [weights, setWeights] = useState(DEFAULT_WEIGHTS);
  const [reviewThreshold, setReviewThreshold] = useState(40);

  useEffect(() => {
    if (!selectedDatasetId) return;
    setLoading(true);
    setErrorMsg(null);
    getEvaluationMetrics(selectedDatasetId)
      .then((res) => setEvaluation(res.data))
      .catch((err) => {
        setEvaluation(null);
        setErrorMsg(extractApiError(err));
      })
      .finally(() => setLoading(false));
  }, [selectedDatasetId, analysisVersion]);

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-12 text-center text-sm text-slate-300 flex items-center justify-center gap-2">
        <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
        Loading evaluation experiments A–F...
      </div>
    );
  }

  if (errorMsg || !evaluation) {
    return (
      <div className="rounded-xl border border-dashed border-slate-700 bg-[#0b1324] p-10 text-center space-y-3">
        <BarChart3 className="h-10 w-10 text-cyan-400 mx-auto" />
        <h3 className="text-base font-semibold text-white">
          Evaluation Results Not Available
        </h3>
        <p className="text-sm text-slate-400 max-w-lg mx-auto">
          {errorMsg ||
            'Run the Full Analysis Pipeline to generate metrics against isolated synthetic ground-truth labels.'}
        </p>
      </div>
    );
  }

  const {
    proposed,
    baseline,
    ablation,
    thresholdSweep,
    patternWiseEvaluation,
    legitimateHubAnalysis,
    disclaimer,
  } = evaluation;

  const comparisonData = [
    {
      method: 'Naive Baseline',
      precision: baseline.precision,
      recall: baseline.recall,
      f1Score: baseline.f1Score,
      falsePositives: baseline.falsePositives,
    },
    {
      method: 'Ablation (No Dwell/Legit)',
      precision: ablation.precision,
      recall: ablation.recall,
      f1Score: ablation.f1Score,
      falsePositives: ablation.falsePositives,
    },
    {
      method: 'Proposed NetraGraph',
      precision: proposed.precision,
      recall: proposed.recall,
      f1Score: proposed.f1Score,
      falsePositives: proposed.falsePositives,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-2.5 text-xs text-amber-200">
          <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
          <span>{disclaimer}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowTuning((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
          >
            <Sliders className="h-3.5 w-3.5 text-cyan-400" />
            {showTuning ? 'Hide Weight Tuning' : 'Tune Weights'}
          </button>
          <a
            href={getExportCsvUrl('evaluation', selectedDatasetId)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-cyan-300"
          >
            <Download className="h-3.5 w-3.5" />
            Export Evaluation CSV
          </a>
        </div>
      </div>

      {showTuning && (
        <div className="rounded-xl border border-cyan-500/30 bg-[#0b1324] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-semibold text-white">
                Configurable Risk Scoring Weights &amp; Review Cutoff
              </h4>
              <p className="text-xs text-slate-400">
                Adjust signal weights and re-run scoring &amp; evaluation live on the selected synthetic dataset.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setWeights(DEFAULT_WEIGHTS);
                  setReviewThreshold(40);
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
              >
                Reset Defaults
              </button>
              <button
                type="button"
                disabled={runningAnalysis}
                onClick={() =>
                  onRunAnalysis?.(selectedDatasetId, {
                    weights,
                    reviewThreshold: Number(reviewThreshold),
                  })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs disabled:opacity-50 cursor-pointer"
              >
                {runningAnalysis ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                Apply &amp; Re-Evaluate
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {Object.entries(weights).map(([key, val]) => (
              <div
                key={key}
                className="p-3 rounded-lg bg-[#070d1a] border border-slate-800"
              >
                <div className="flex justify-between mb-1">
                  <span className="text-slate-300 font-mono">{key}</span>
                  <span className="text-cyan-300 font-mono font-semibold">
                    {val} pts
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={50}
                  value={val}
                  onChange={(e) =>
                    setWeights((prev) => ({
                      ...prev,
                      [key]: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-cyan-400"
                />
              </div>
            ))}
            <div className="p-3 rounded-lg bg-[#070d1a] border border-slate-800">
              <div className="flex justify-between mb-1">
                <span className="text-slate-300 font-mono">reviewCutoff</span>
                <span className="text-amber-300 font-mono font-semibold">
                  &ge; {reviewThreshold}
                </span>
              </div>
              <input
                type="range"
                min={20}
                max={80}
                step={5}
                value={reviewThreshold}
                onChange={(e) => setReviewThreshold(Number(e.target.value))}
                className="w-full accent-amber-400"
              />
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          title="Proposed Precision"
          value={fmtPct(proposed.precision)}
          subtitle={`Baseline: ${fmtPct(baseline.precision)}`}
          icon={Target}
          accent="green"
        />
        <StatCard
          title="Proposed Recall"
          value={fmtPct(proposed.recall)}
          subtitle={`Baseline: ${fmtPct(baseline.recall)}`}
          icon={CheckCircle2}
          accent="cyan"
        />
        <StatCard
          title="Proposed F1-Score"
          value={fmtPct(proposed.f1Score)}
          subtitle={`Ablation: ${fmtPct(ablation.f1Score)}`}
          icon={TrendingUp}
          accent="green"
        />
        <StatCard
          title="Ring-Level Recall"
          value={fmtPct(proposed.ringRecall)}
          subtitle={`${proposed.ringsDetectedAny}/${proposed.totalRings} planted rings detected`}
          icon={BarChart3}
          accent="cyan"
        />
        <StatCard
          title="False Positives (FPR)"
          value={`${proposed.falsePositives} (${fmtPct(proposed.falsePositiveRate)})`}
          subtitle={`Baseline: ${baseline.falsePositives} FP • Ablation: ${ablation.falsePositives} FP`}
          icon={AlertCircle}
          accent="amber"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ConfusionMatrixCard
          title="Proposed NetraGraph Confusion Matrix"
          subtitle={`Threshold: riskScore >= ${evaluation.thresholdUsed}`}
          matrix={proposed.confusionMatrix}
        />
        <ConfusionMatrixCard
          title="Experiment A: Naive Degree/Volume Baseline"
          subtitle={baseline.ruleDescription}
          matrix={baseline.confusionMatrix}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <BaselineComparisonChart data={comparisonData} />

        <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-5">
          <h4 className="text-sm font-semibold text-white">
            Experiment D: Risk Threshold Sweep (20–90)
          </h4>
          <p className="text-xs text-slate-400 mt-0.5">
            Precision, Recall, F1, and False-Positive Rate across scoring cutoffs
          </p>
          <div className="h-64 mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={thresholdSweep}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="threshold" stroke="#94a3b8" fontSize={12} />
                <YAxis domain={[0, 1]} stroke="#94a3b8" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#070d1a',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#f8fafc',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line
                  type="monotone"
                  dataKey="precision"
                  name="Precision"
                  stroke="#22d3ee"
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="recall"
                  name="Recall"
                  stroke="#3b82f6"
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="f1Score"
                  name="F1-Score"
                  stroke="#10b981"
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="falsePositiveRate"
                  name="FPR"
                  stroke="#ef4444"
                  strokeWidth={2}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-5">
          <h4 className="text-sm font-semibold text-white">
            Experiment E: Pattern-Wise Account &amp; Network Recall
          </h4>
          <p className="text-xs text-slate-400 mt-0.5">
            Detection recall across all 6 planted suspicious pattern categories
          </p>
          <div className="h-64 mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={patternWiseEvaluation}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="patternType"
                  stroke="#94a3b8"
                  fontSize={10}
                  tickFormatter={(v) => v.replace(/_/g, ' ').slice(0, 12)}
                />
                <YAxis domain={[0, 1]} stroke="#94a3b8" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#070d1a',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#f8fafc',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="recall"
                  name="Account Recall"
                  fill="#22d3ee"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="networkRecall"
                  name="Ring Recall"
                  fill="#10b981"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-5">
          <h4 className="text-sm font-semibold text-white">
            Experiment F: False Positives by Account Type
          </h4>
          <p className="text-xs text-slate-400 mt-0.5">
            Comparing false-positive counts across legitimate account roles
          </p>
          <div className="overflow-x-auto mt-4">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 pr-3">Account Type</th>
                  <th className="py-2 pr-3">Legit Count</th>
                  <th className="py-2 pr-3">Baseline FP</th>
                  <th className="py-2 pr-3">Ablation FP</th>
                  <th className="py-2">Proposed FP (FPR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {(legitimateHubAnalysis?.byAccountType || []).map((row) => (
                  <tr key={row.accountType} className="text-slate-200">
                    <td className="py-2.5 pr-3 font-semibold">
                      {row.accountType}
                    </td>
                    <td className="py-2.5 pr-3 font-mono">
                      {row.totalLegitimateAccounts}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-red-300">
                      {row.baselineFalsePositives}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-amber-300">
                      {row.ablationFalsePositives}
                    </td>
                    <td className="py-2.5 font-mono text-emerald-300 font-semibold">
                      {row.proposedFalsePositives} ({fmtPct(row.proposedFpr)})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-5">
        <h4 className="text-sm font-semibold text-white">
          Hard Legitimate Benchmark Accounts (False-Positive Stress Test)
        </h4>
        <p className="text-xs text-slate-400 mt-0.5">
          Performance on the 5 planted legitimate edge-case behaviors designed to resemble suspicious hubs
        </p>
        <div className="overflow-x-auto mt-4">
          <table className="w-full text-left text-xs">
            <thead className="text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2 pr-3">Benchmark Type</th>
                <th className="py-2 pr-3">Accounts</th>
                <th className="py-2 pr-3">Baseline FP</th>
                <th className="py-2 pr-3">Ablation FP</th>
                <th className="py-2 pr-3">Proposed FP</th>
                <th className="py-2">Proposed Avg / Max Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {(legitimateHubAnalysis?.hardLegitimateBenchmarks || []).map(
                (b) => (
                  <tr key={b.hardLegitimateType} className="text-slate-200">
                    <td className="py-2.5 pr-3 font-mono text-cyan-300">
                      {b.hardLegitimateType}
                    </td>
                    <td className="py-2.5 pr-3 font-mono">{b.accountCount}</td>
                    <td className="py-2.5 pr-3 font-mono text-red-300">
                      {b.baselineFalsePositives}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-amber-300">
                      {b.ablationFalsePositives}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-emerald-300 font-semibold">
                      {b.proposedFalsePositives}
                    </td>
                    <td className="py-2.5 font-mono">
                      {b.avgProposedScore} / {b.maxProposedScore}
                    </td>
                  </tr>
                )
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
