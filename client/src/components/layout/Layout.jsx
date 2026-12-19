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
    <div className="relative min-h-screen flex text-slate-100 overflow-x-hidden">
      {/* Cosmic ambient glow accents inspired by glassmorphic reference */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-24 left-1/4 h-96 w-96 rounded-full bg-cyan-500/15 blur-[130px]" />
        <div className="absolute top-1/3 right-1/6 h-[420px] w-[420px] rounded-full bg-violet-600/20 blur-[140px]" />
        <div className="absolute -bottom-24 left-1/2 h-80 w-96 rounded-full bg-blue-600/15 blur-[130px]" />
      </div>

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
        <main className="flex-1 p-6 overflow-y-auto space-y-5">
          {analysisMessage && (
            <div className="p-3.5 rounded-2xl glass-card border-emerald-400/35 bg-emerald-500/10 text-emerald-100 text-xs flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" />
                <span>{analysisMessage}</span>
              </div>
              <button
                type="button"
                onClick={onClearAnalysisMessage}
                className="p-1 rounded-full hover:bg-white/10 text-emerald-200 cursor-pointer"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          {children}
        </main>
        <footer className="px-6 py-2.5 border-t border-white/10 bg-[#050a1c]/65 backdrop-blur-md text-[11px] text-slate-400 flex flex-wrap items-center justify-between gap-2">
          <span>
            SIMULATION — SYNTHETIC DATA ONLY • A risk flag is not proof of
            wrongdoing. Results are intended for human review.
          </span>
          <span className="font-mono text-cyan-200/70">
            5 Fictional Banks • JS Graph Engine
          </span>
        </footer>
      </div>
    </div>
  );
}
