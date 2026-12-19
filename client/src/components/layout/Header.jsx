import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Play,
  RefreshCw,
  X,
  XCircle,
} from 'lucide-react';

export default function Header({
  health,
  loadingHealth,
  onRefreshHealth,
  datasets = [],
  selectedDatasetId = '',
  onSelectDataset,
  onRunAnalysis,
  runningAnalysis = false,
}) {
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const isConnected = health?.database?.readyState === 1;
  const activeDataset = datasets.find((d) => d._id === selectedDatasetId);

  return (
    <header className="border-b border-slate-800/80 bg-[#0b1324]/95 backdrop-blur">
      {!bannerDismissed && (
        <div className="px-6 py-2 bg-amber-500/10 border-b border-amber-500/20 flex items-center justify-between gap-3 text-xs text-amber-200">
          <div className="flex items-center gap-2 font-medium">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <span>
              SIMULATION — SYNTHETIC DATA ONLY. A risk flag is not proof of
              wrongdoing. Results are intended for human review.
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline text-amber-300/80 font-mono">
              5 Fictional Banks • JS Graph Engine
            </span>
            <button
              type="button"
              onClick={() => setBannerDismissed(true)}
              className="p-0.5 rounded hover:bg-amber-500/20 text-amber-300 cursor-pointer"
              aria-label="Dismiss synthetic data banner"
              title="Dismiss banner"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <div className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-white">
            Cross-Bank Mule Network Analytics
          </h2>
          <p className="text-xs text-slate-400">
            Graph-based transaction monitoring &amp; false-positive reduction dashboard
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {datasets.length > 0 && (
            <select
              value={selectedDatasetId}
              onChange={(e) => onSelectDataset?.(e.target.value)}
              className="rounded-lg bg-[#070d1a] border border-slate-700 px-3 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-400"
              aria-label="Active Simulation Dataset"
            >
              {datasets.map((ds) => (
                <option key={ds._id} value={ds._id}>
                  {ds.name} ({ds.counts.accounts} accts • {ds.analysisStatus})
                </option>
              ))}
            </select>
          )}

          {activeDataset && (
            <button
              type="button"
              onClick={() => onRunAnalysis?.(activeDataset._id)}
              disabled={runningAnalysis}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition disabled:opacity-50 cursor-pointer"
            >
              {runningAnalysis ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Running Pipeline...
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  {activeDataset.analysisStatus === 'COMPLETED'
                    ? 'Re-run Analysis'
                    : 'Run Full Analysis'}
                </>
              )}
            </button>
          )}

          <div
            className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border ${
              isConnected
                ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                : 'bg-red-500/10 text-red-300 border-red-500/30'
            }`}
          >
            {isConnected ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <XCircle className="h-3.5 w-3.5 text-red-400" />
            )}
            <span>
              API: {health ? health.status.toUpperCase() : 'UNREACHABLE'}
            </span>
          </div>

          <button
            type="button"
            onClick={onRefreshHealth}
            disabled={loadingHealth}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition disabled:opacity-50 cursor-pointer"
            title="Refresh Health"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loadingHealth ? 'animate-spin' : ''}`}
            />
          </button>
        </div>
      </div>
    </header>
  );
}
