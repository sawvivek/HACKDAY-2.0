import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  GitBranch,
  Layers,
  Loader2,
  Play,
  ShieldAlert,
  Target,
  TrendingUp,
  Users,
} from 'lucide-react';
import StatCard from '../components/dashboard/StatCard';
import {
  AccountTypeDistributionChart,
  RiskDistributionChart,
} from '../components/dashboard/RiskChart';
import {
  ActivityTimelineChart,
  BaselineComparisonChart,
  TransactionsByBankChart,
} from '../components/dashboard/TransactionChart';
import { extractApiError, getDashboardSummary } from '../services/api';

function fmtPct(val) {
  if (val === null || val === undefined) return 'N/A';
  return `${(val * 100).toFixed(1)}%`;
}

export default function Dashboard({
  healthError,
  datasets,
  selectedDatasetId,
  onRunAnalysis,
  runningAnalysis,
  analysisVersion,
}) {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  const loadSummary = useCallback(async () => {
    if (!selectedDatasetId) {
      setSummary(null);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await getDashboardSummary(selectedDatasetId);
      setSummary(res.data);
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [selectedDatasetId, analysisVersion]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  if (datasets.length === 0) {
    return (
      <div className="space-y-6">
        {healthError && (
          <div className="p-4 rounded-xl border border-red-500/40 bg-red-500/10 text-red-200 text-sm flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
            <span>{healthError}</span>
          </div>
        )}

        <div className="rounded-xl border border-dashed border-slate-700 bg-[#0b1324] p-10 text-center">
          <Users className="h-10 w-10 text-cyan-400 mx-auto" />
          <h3 className="mt-3 text-lg font-semibold text-white">
            No Synthetic Datasets Found
          </h3>
          <p className="mt-1 text-sm text-slate-400 max-w-lg mx-auto">
            Create your first synthetic cross-bank dataset in Dataset Management to inspect networks, risk scores, and evaluation metrics.
          </p>
          <Link
            to="/datasets"
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm transition"
          >
            Go to Dataset Management
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  const kpis = summary?.kpis;
  const isCompleted = summary?.dataset?.analysisStatus === 'COMPLETED';

  return (
    <div className="space-y-6">
      {(healthError || errorMsg) && (
        <div className="p-4 rounded-xl border border-red-500/40 bg-red-500/10 text-red-200 text-sm flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
          <span>{healthError || errorMsg}</span>
        </div>
      )}

      {!loading && summary && !isCompleted && (
        <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-cyan-200">
              Analysis Pipeline Not Yet Completed for &ldquo;{summary.dataset.name}&rdquo;
            </h3>
            <p className="text-xs text-cyan-100/80 mt-1">
              Run the full backend pipeline (Graph Builder → Feature Engine → Pattern Detectors → Risk Scoring → Clustering → Evaluation) to populate all risk metrics.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onRunAnalysis?.(selectedDatasetId)}
            disabled={runningAnalysis}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs cursor-pointer"
          >
            {runningAnalysis ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-4 w-4" />
            )}
            Run Complete Analysis
          </button>
        </div>
      )}

      {loading && !summary ? (
        <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-10 text-center text-sm text-slate-300 flex items-center justify-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
          Loading dashboard summary...
        </div>
      ) : summary ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            <StatCard
              title="Total Accounts"
              value={kpis.totalAccounts.toLocaleString()}
              subtitle={`Seed: ${summary.dataset.seed}`}
              icon={Users}
              accent="cyan"
            />
            <StatCard
              title="Total Transactions"
              value={kpis.totalTransactions.toLocaleString()}
              subtitle={`${summary.dataset.simulationDays} simulated days`}
              icon={GitBranch}
              accent="blue"
            />
            <StatCard
              title="Banks Involved"
              value={kpis.banksInvolved}
              subtitle="Alpha • Beta • Gamma • Delta • Epsilon"
              icon={Building2}
              accent="cyan"
            />
            <StatCard
              title="Accounts Flagged"
              value={kpis.accountsFlagged}
              subtitle="Medium & High risk (score >= 40)"
              icon={ShieldAlert}
              accent="amber"
            />
            <StatCard
              title="High-Risk Accounts"
              value={kpis.highRiskAccounts}
              subtitle={`Medium: ${kpis.mediumRiskAccounts} • Low: ${kpis.lowRiskAccounts}`}
              icon={ShieldAlert}
              accent="red"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Suspicious Clusters"
              value={kpis.suspiciousClusters}
              subtitle={`Ring Recall: ${fmtPct(kpis.ringRecall)}`}
              icon={Layers}
              accent="amber"
            />
            <StatCard
              title="Precision"
              value={fmtPct(kpis.precision)}
              subtitle={`False Positives: ${kpis.falsePositives ?? 'N/A'}`}
              icon={Target}
              accent="green"
            />
            <StatCard
              title="Recall"
              value={fmtPct(kpis.recall)}
              subtitle="Account-level synthetic recall"
              icon={CheckCircle2}
              accent="cyan"
            />
            <StatCard
              title="F1-Score"
              value={fmtPct(kpis.f1Score)}
              subtitle="Harmonic mean of precision & recall"
              icon={TrendingUp}
              accent="green"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <RiskDistributionChart data={summary.riskDistribution} />
            <TransactionsByBankChart data={summary.transactionsByBank} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ActivityTimelineChart data={summary.dailyTimeline} />
            <AccountTypeDistributionChart
              data={summary.accountTypeDistribution}
            />
          </div>

          {summary.baselineComparison?.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2">
                <BaselineComparisonChart data={summary.baselineComparison} />
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-5 flex flex-col justify-between">
                <div>
                  <h4 className="text-sm font-semibold text-white">
                    False-Positive Reduction Summary
                  </h4>
                  <p className="text-xs text-slate-400 mt-1">
                    Comparing naive degree/volume flagging against NetraGraph&apos;s dwell-time and legitimacy controls on synthetic data.
                  </p>
                  <div className="mt-4 space-y-2.5">
                    {summary.baselineComparison.map((row) => (
                      <div
                        key={row.method}
                        className="p-3 rounded-lg bg-[#070d1a] border border-slate-800 flex items-center justify-between text-xs"
                      >
                        <div>
                          <p className="font-semibold text-white">
                            {row.method}
                          </p>
                          <p className="text-slate-400 mt-0.5">
                            P: {fmtPct(row.precision)} • R: {fmtPct(row.recall)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono font-bold text-cyan-300">
                            {row.falsePositives} FP
                          </p>
                          <p className="text-[11px] text-slate-500">
                            F1: {fmtPct(row.f1Score)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link
                    to="/network"
                    className="flex-1 text-center px-3 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs transition"
                  >
                    Open Network Graph
                  </Link>
                  <Link
                    to="/evaluation"
                    className="flex-1 text-center px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs transition"
                  >
                    Full Evaluation
                  </Link>
                </div>
              </div>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
