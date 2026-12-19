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
        <main className="flex-1 p-6 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
