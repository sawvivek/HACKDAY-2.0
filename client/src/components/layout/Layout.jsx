import { CheckCircle2, X } from 'lucide-react';
import Sidebar from './Sidebar';
import Header from './Header';

export default function Layout({
  children,
  health,
  loadingHealth,
  onRefreshHealth,
  datasets,
  selectedDatasetId,
  onSelectDataset,
  onRunAnalysis,
  runningAnalysis,
  analysisMessage,
  onClearAnalysisMessage,
}) {
  return (
    <div className="min-h-screen flex bg-[#070d1a] text-slate-100">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <Header
          health={health}
          loadingHealth={loadingHealth}
          onRefreshHealth={onRefreshHealth}
          datasets={datasets}
          selectedDatasetId={selectedDatasetId}
          onSelectDataset={onSelectDataset}
          onRunAnalysis={onRunAnalysis}
          runningAnalysis={runningAnalysis}
        />
        <main className="flex-1 p-6 overflow-y-auto space-y-4">
          {analysisMessage && (
            <div className="p-3.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-200 text-xs flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                <span>{analysisMessage}</span>
              </div>
              <button
                type="button"
                onClick={onClearAnalysisMessage}
                className="p-1 rounded hover:bg-emerald-500/20 text-emerald-300 cursor-pointer"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          {children}
        </main>
        <footer className="px-6 py-2.5 border-t border-slate-800/70 bg-[#090f1d] text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2">
          <span>
            SIMULATION — SYNTHETIC DATA ONLY • A risk flag is not proof of
            wrongdoing. Results are intended for human review.
          </span>
          <span className="font-mono text-slate-500">
            5 Fictional Banks • JS Graph Engine
          </span>
        </footer>
      </div>
    </div>
  );
}
