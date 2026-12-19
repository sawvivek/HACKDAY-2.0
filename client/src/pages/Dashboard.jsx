import { Link } from 'react-router-dom';
import {
  Building2,
  Database,
  GitBranch,
  Layers,
  ShieldCheck,
  Users,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';

export default function Dashboard({
  health,
  healthError,
  datasets,
  loadingDatasets,
}) {
  const latest = datasets?.[0] || null;

  return (
    <div className="space-y-6">
      {healthError && (
        <div className="p-4 rounded-xl border border-red-500/40 bg-red-500/10 text-red-200 text-sm flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Backend Connection Error</p>
            <p className="text-red-300/90 mt-0.5">{healthError}</p>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-cyan-500/25 bg-gradient-to-br from-[#0e1930] to-[#0b1324] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
              Phases 1–2 Active — Data Generator, Graph Builder &amp; Feature Engine
            </span>
            <h3 className="mt-3 text-2xl font-bold text-white">
              Welcome to NetraGraph
            </h3>
            <p className="mt-1 text-sm text-slate-300 max-w-3xl">
              Generate synthetic cross-bank transaction graphs across five fictional banks,
              extract graph/financial/timing/network/history features, and inspect networks interactively in Cytoscape.js.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/network"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm transition"
            >
              Explore Network Graph
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/datasets"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 font-semibold text-sm transition"
            >
              Dataset Management
            </Link>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-5">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium uppercase tracking-wider">
            <span>Backend &amp; MongoDB</span>
            <Database className="h-4 w-4 text-cyan-400" />
          </div>
          <p className="mt-3 text-2xl font-bold text-white">
            {health?.database?.status === 'connected' ? 'Connected' : 'Disconnected'}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            DB: {health?.database?.name || 'netragraph'} ({datasets.length} saved runs)
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-5">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium uppercase tracking-wider">
            <span>Latest Accounts</span>
            <Users className="h-4 w-4 text-blue-400" />
          </div>
          <p className="mt-3 text-2xl font-bold text-white">
            {loadingDatasets ? '...' : latest ? latest.counts.accounts.toLocaleString() : '0'}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {latest
              ? `${latest.counts.legitimateHubs} legitimate hubs • ${latest.counts.suspiciousAccounts} planted`
              : 'Generate a dataset to begin'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-5">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium uppercase tracking-wider">
            <span>Latest Transactions</span>
            <GitBranch className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-3 text-2xl font-bold text-white">
            {loadingDatasets ? '...' : latest ? latest.counts.transactions.toLocaleString() : '0'}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {latest
              ? `${latest.config.simulationDays} simulated days • Seed: ${latest.seed}`
              : 'Chronological validated edges'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-5">
          <div className="flex items-center justify-between text-slate-400 text-xs font-medium uppercase tracking-wider">
            <span>Fictional Banks</span>
            <Building2 className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-3 text-2xl font-bold text-white">
            {latest ? latest.counts.banks : 5}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Alpha • Beta • Gamma • Delta • Epsilon
          </p>
        </div>
      </div>

      {latest ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-5">
            <h4 className="text-sm font-semibold text-white flex items-center gap-2">
              <Building2 className="h-4 w-4 text-cyan-400" />
              Latest Dataset — Bank Distribution ({latest.name})
            </h4>
            <div className="mt-4 space-y-3">
              {Object.entries(latest.bankBreakdown || {}).map(([bank, count]) => {
                const pct = latest.counts.accounts
                  ? Math.round((count / latest.counts.accounts) * 100)
                  : 0;
                return (
                  <div key={bank}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-300 font-medium">{bank}</span>
                      <span className="text-slate-400">
                        {count} accounts ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-cyan-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-5">
            <h4 className="text-sm font-semibold text-white flex items-center gap-2">
              <Layers className="h-4 w-4 text-cyan-400" />
              Planted Pattern Topology (Ground Truth Summary)
            </h4>
            <p className="text-xs text-slate-400 mt-1">
              Ground-truth labels are stored separately from Account/Transaction records and reserved for Phase 5 Evaluation.
            </p>
            <div className="mt-4 space-y-2.5 max-h-64 overflow-y-auto pr-1">
              {(latest.patternSummary || []).map((pat) => (
                <div
                  key={pat.patternId}
                  className="p-3 rounded-lg border border-slate-800 bg-[#070d1a] flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-cyan-300">
                        {pat.patternId}
                      </span>
                      <span className="text-xs font-semibold text-white">
                        {pat.patternType}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {pat.description}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-semibold text-slate-200">
                      {pat.accountCount} accts
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {pat.transactionCount} txns
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-700 bg-[#0b1324]/60 p-8 text-center">
          <ShieldCheck className="h-10 w-10 text-cyan-400 mx-auto" />
          <h4 className="mt-3 text-base font-semibold text-white">
            No Synthetic Datasets Generated Yet
          </h4>
          <p className="mt-1 text-sm text-slate-400 max-w-lg mx-auto">
            Head to Dataset Management to configure a random seed, account count, and transaction volume, and persist your first synthetic simulation into MongoDB.
          </p>
          <Link
            to="/datasets"
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm transition"
          >
            Generate First Dataset
          </Link>
        </div>
      )}
    </div>
  );
}
