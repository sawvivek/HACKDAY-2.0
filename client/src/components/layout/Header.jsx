import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Image as ImageIcon,
  Loader2,
  Palette,
  RefreshCw,
  X,
  XCircle,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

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
  const { themeMeta, backdropMeta, cycleTheme, cycleBackdrop } = useTheme();
  const isConnected = health?.database?.readyState === 1;
  const activeDataset = datasets.find((d) => d._id === selectedDatasetId);

  return (
    <header className="sticky top-0 z-30 border-b ng-header-surface backdrop-blur-xl">
      {!bannerDismissed && (
        <div className="px-6 py-2 bg-gradient-to-r from-cyan-500/10 via-indigo-500/10 to-amber-500/10 border-b border-white/10 flex items-center justify-between gap-3 text-xs text-amber-100">
          <div className="flex items-center gap-2 font-medium">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-300 shrink-0" />
            <span>
              SIMULATION — SYNTHETIC DATA ONLY. A risk flag is not proof of
              wrongdoing. Results are intended for human review.
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline text-cyan-200/80 font-mono">
              5 Fictional Banks • JS Graph Engine
            </span>
            <button
              type="button"
              onClick={() => setBannerDismissed(true)}
              className="p-0.5 rounded-full hover:bg-white/10 text-amber-200 cursor-pointer"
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
          <h2 className="text-lg font-bold tracking-tight text-white">
            Cross-Bank Mule Network{' '}
            <span className="text-glow-gradient">Analytics</span>
          </h2>
          <p className="text-xs text-slate-300/80">
            Real-time graph risk intelligence &amp; false-positive defense
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {datasets.length > 0 && (
            <select
              value={selectedDatasetId}
              onChange={(e) => onSelectDataset?.(e.target.value)}
              className="glass-input rounded-full px-3.5 py-1.5 text-xs"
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
              className="btn-glow inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              {runningAnalysis ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Running Pipeline...
                </>
              ) : (
                <>
                  {activeDataset.analysisStatus === 'COMPLETED'
                    ? 'Re-run Analysis'
                    : 'Run Full Analysis'}
                  <ArrowRight className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={cycleBackdrop}
            className="btn-glass inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer"
            aria-label="Switch background backdrop"
            title="Switch background image (Command Ops / Holo Glass / Minimal Mesh)"
          >
            <ImageIcon className="h-3.5 w-3.5 text-cyan-300" />
            <span className="hidden md:inline">{backdropMeta.label}</span>
          </button>

          <button
            type="button"
            onClick={cycleTheme}
            className="btn-glass inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer"
            aria-label="Switch color theme"
            title="Switch website color theme"
          >
            <span
              className={`h-2.5 w-2.5 rounded-full bg-gradient-to-r ${themeMeta.swatch}`}
            />
            <Palette className="h-3.5 w-3.5 text-cyan-300" />
            <span className="hidden sm:inline">{themeMeta.label}</span>
          </button>

          <div
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium backdrop-blur-md border ${
              isConnected
                ? 'bg-emerald-400/10 text-emerald-200 border-emerald-400/30'
                : 'bg-red-400/10 text-red-200 border-red-400/30'
            }`}
          >
            {isConnected ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
            ) : (
              <XCircle className="h-3.5 w-3.5 text-red-300" />
            )}
            <span>
              API: {health ? health.status.toUpperCase() : 'UNREACHABLE'}
            </span>
          </div>

          <button
            type="button"
            onClick={onRefreshHealth}
            disabled={loadingHealth}
            className="btn-glass inline-flex items-center justify-center p-2 rounded-full text-xs disabled:opacity-50 cursor-pointer"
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
