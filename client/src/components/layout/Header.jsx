import { AlertTriangle, CheckCircle2, RefreshCw, XCircle } from 'lucide-react';

export default function Header({ health, loadingHealth, onRefreshHealth }) {
  const isConnected = health?.database?.readyState === 1;

  return (
    <header className="border-b border-slate-800/80 bg-[#0b1324]/90 backdrop-blur">
      <div className="px-6 py-2 bg-amber-500/10 border-b border-amber-500/20 flex items-center justify-between gap-3 text-xs text-amber-200">
        <div className="flex items-center gap-2 font-medium">
          <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
          <span>
            SIMULATION — SYNTHETIC DATA ONLY. A risk flag is not proof of
            wrongdoing. Results are intended for human review.
          </span>
        </div>
        <span className="hidden sm:inline text-amber-300/80 font-mono">
          5 Fictional Banks • JS Engine
        </span>
      </div>

      <div className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-white">
            Cross-Bank Mule Network Analytics
          </h2>
          <p className="text-xs text-slate-400">
            Phase 2 Active: Directed Graph Builder, Feature Engine &amp; Cytoscape Network Explorer
          </p>
        </div>

        <div className="flex items-center gap-3">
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
              API: {health ? health.status.toUpperCase() : 'UNREACHABLE'} • DB:{' '}
              {health?.database?.status || 'disconnected'}
            </span>
          </div>

          <button
            type="button"
            onClick={onRefreshHealth}
            disabled={loadingHealth}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loadingHealth ? 'animate-spin' : ''}`}
            />
            Check Health
          </button>
        </div>
      </div>
    </header>
  );
}
