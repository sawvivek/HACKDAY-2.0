import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Database,
  GitBranch,
  Layers,
  Loader2,
  Network,
  Play,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Users,
  Zap,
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
          <div className="p-4 rounded-2xl glass-card border-red-400/40 bg-red-500/10 text-red-200 text-sm flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-red-300 shrink-0 mt-0.5" />
            <span>{healthError}</span>
          </div>
        )}

        <div className="glass-card rounded-3xl overflow-hidden">
          <div className="relative h-48 sm:h-56 overflow-hidden">
            <img
              src="/images/graph-flow-showcase.jpg"
              alt="NetraGraph cross-bank telemetry showcase"
              className="w-full h-full object-cover"
            />
            <div className="ng-image-overlay absolute inset-0 bg-gradient-to-t from-[#040817] via-[#040817]/40 to-transparent flex items-end justify-center pb-5">
              <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-xs font-medium text-white">
                <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
                NetraGraph • Cross-Bank Mule Intelligence
              </span>
            </div>
          </div>
          <div className="p-8 sm:p-10 text-center">
            <Users className="h-9 w-9 text-cyan-300 mx-auto" />
            <h3 className="mt-3 text-xl font-bold text-white">
              No Synthetic Datasets Found
            </h3>
            <p className="mt-1.5 text-sm text-slate-300 max-w-lg mx-auto">
              Create your first synthetic cross-bank dataset in Dataset Management to inspect networks, risk scores, and evaluation metrics.
            </p>
            <Link
              to="/datasets"
              className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-full btn-glow font-semibold text-sm"
            >
              Go to Dataset Management
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const kpis = summary?.kpis;
  const isCompleted = summary?.dataset?.analysisStatus === 'COMPLETED';

  const heroCards = [
    {
      to: '/network',
      icon: Zap,
      title: 'Interactive Graph Explorer',
      desc: 'Trace cross-bank flows & clusters',
    },
    {
      to: '/accounts',
      icon: Sparkles,
      title: 'Explainable Risk Scoring',
      desc: 'Reason codes & FIFO dwell proof',
    },
    {
      to: '/evaluation',
      icon: ShieldCheck,
      title: 'False-Positive Defense',
      desc: 'Baseline vs ablation benchmark',
    },
  ];

  return (
    <div className="space-y-6">
      {(healthError || errorMsg) && (
        <div className="p-4 rounded-2xl glass-card border-red-400/40 bg-red-500/10 text-red-200 text-sm flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-red-300 shrink-0 mt-0.5" />
          <span>{healthError || errorMsg}</span>
        </div>
      )}

      {!loading && summary && !isCompleted && (
        <div className="glass-card rounded-2xl p-5 border-cyan-400/35 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-cyan-200">
              Analysis Pipeline Not Yet Completed for &ldquo;{summary.dataset.name}&rdquo;
            </h3>
            <p className="text-xs text-slate-300 mt-1">
              Run the full backend pipeline (Graph Builder → Feature Engine → Pattern Detectors → Risk Scoring → Clustering → Evaluation) to populate all risk metrics.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onRunAnalysis?.(selectedDatasetId)}
            disabled={runningAnalysis}
            className="btn-glow inline-flex items-center gap-2 px-5 py-2 rounded-full font-semibold text-xs cursor-pointer"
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
        <div className="glass-card rounded-2xl p-10 text-center text-sm text-slate-200 flex items-center justify-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin text-cyan-300" />
          Loading dashboard summary...
        </div>
      ) : summary ? (
        <>
          {/* Reference-inspired Frosted Glass Hero Showcase */}
          <section className="glass-card rounded-3xl p-6 sm:p-8 relative overflow-hidden">
            <div className="pointer-events-none absolute -right-12 -top-12 h-72 w-72 rounded-full bg-cyan-400/15 blur-3xl" />
            <div className="pointer-events-none absolute left-1/3 -bottom-16 h-64 w-64 rounded-full bg-violet-500/20 blur-3xl" />

            <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-5">
                <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full glass-subcard text-xs font-medium text-cyan-200">
                  <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
                  <span>Next-Gen Cross-Bank Graph Intelligence</span>
                </div>

                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-[1.12]">
                  Smarter{' '}
                  <span className="text-glow-gradient">Graph Risk</span>
                  <br />
                  for Cleaner Compliance
                </h1>

                <p className="text-sm text-slate-300 max-w-xl leading-relaxed">
                  Detect suspicious cross-bank mule networks, layering chains, and circular flows while suppressing false positives on high-volume merchants, payrolls, and payment gateways.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    to="/network"
                    className="btn-glow inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-semibold"
                  >
                    Start Exploring
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/datasets"
                    className="btn-glass inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold"
                  >
                    <Database className="h-4 w-4 text-cyan-300" />
                    Dataset Studio
                  </Link>
                </div>

                <div className="inline-flex flex-wrap items-center gap-3 px-4 py-2 rounded-2xl glass-subcard text-xs text-slate-200">
                  <span className="inline-flex items-center gap-1.5 font-medium text-cyan-200">
                    <Network className="h-3.5 w-3.5" />
                    {kpis.banksInvolved} Fictional Banks
                  </span>
                  <span className="text-white/20">•</span>
                  <span>{kpis.totalAccounts.toLocaleString()} Accounts</span>
                  <span className="text-white/20">•</span>
                  <span>{kpis.totalTransactions.toLocaleString()} Txns</span>
                  <span className="text-white/20">•</span>
                  <span className="text-emerald-300 font-medium">
                    F1 {fmtPct(kpis.f1Score)}
                  </span>
                </div>
              </div>

              <div className="lg:col-span-5 space-y-3">
                <Link
                  to="/network"
                  className="group relative block h-40 sm:h-44 rounded-2xl overflow-hidden glass-subcard border border-white/15 hover:border-cyan-300/45 transition-all"
                >
                  <img
                    src="/images/architecture-layers.jpg"
                    alt="Layered cross-bank graph architecture visualization"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="ng-image-overlay absolute inset-0 bg-gradient-to-t from-[#040817]/95 via-[#040817]/35 to-transparent p-4 flex flex-col justify-end">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                          4-Stage Graph Engine
                        </p>
                        <p className="text-xs font-medium text-white mt-0.5">
                          Explore Cross-Bank Mule Clusters
                        </p>
                      </div>
                      <span className="h-8 w-8 rounded-full bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center text-white group-hover:translate-x-0.5 transition-transform">
                        <ArrowRight className="h-4 w-4" />
                      </span>
                    </div>
                  </div>
                </Link>

                {heroCards.map((card) => {
                  const Icon = card.icon;
                  return (
                    <Link
                      key={card.to}
                      to={card.to}
                      className="group flex items-center justify-between gap-3.5 p-3.5 rounded-2xl glass-subcard hover:bg-white/[0.08] hover:border-cyan-300/35 transition-all"
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-cyan-300 group-hover:scale-105 transition-transform shrink-0">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div>
                          <h3 className="text-sm font-semibold text-white">
                            {card.title}
                          </h3>
                          <p className="text-xs text-slate-300/80 mt-0.5">
                            {card.desc}
                          </p>
                        </div>
                      </div>
                      <ArrowRight className="h-4 w-4 text-slate-300 group-hover:text-cyan-300 group-hover:translate-x-0.5 transition-all shrink-0" />
                    </Link>
                  );
                })}
              </div>
            </div>
          </section>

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
              <div className="glass-card rounded-2xl p-5 flex flex-col justify-between">
                <div>
                  <h4 className="text-sm font-semibold text-white">
                    False-Positive Reduction Summary
                  </h4>
                  <p className="text-xs text-slate-300/75 mt-1">
                    Comparing naive degree/volume flagging against NetraGraph&apos;s dwell-time and legitimacy controls on synthetic data.
                  </p>
                  <div className="mt-4 space-y-2.5">
                    {summary.baselineComparison.map((row) => (
                      <div
                        key={row.method}
                        className="p-3 rounded-xl glass-subcard flex items-center justify-between text-xs"
                      >
                        <div>
                          <p className="font-semibold text-white">
                            {row.method}
                          </p>
                          <p className="text-slate-300/75 mt-0.5">
                            P: {fmtPct(row.precision)} • R: {fmtPct(row.recall)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono font-bold text-cyan-300">
                            {row.falsePositives} FP
                          </p>
                          <p className="text-[11px] text-slate-400">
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
                    className="flex-1 text-center px-3 py-2 rounded-full btn-glow font-semibold text-xs"
                  >
                    Open Network Graph
                  </Link>
                  <Link
                    to="/evaluation"
                    className="flex-1 text-center px-3 py-2 rounded-full btn-glass font-semibold text-xs"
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
