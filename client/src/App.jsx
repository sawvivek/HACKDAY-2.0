import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import Layout from './components/layout/Layout';
import Dashboard from './pages/Dashboard';
import {
  extractApiError,
  getDatasets,
  getHealth,
  runFullAnalysis,
} from './services/api';

const Network = lazy(() => import('./pages/Network'));
const Accounts = lazy(() => import('./pages/Accounts'));
const AccountDetails = lazy(() => import('./pages/AccountDetails'));
const Clusters = lazy(() => import('./pages/Clusters'));
const Evaluation = lazy(() => import('./pages/Evaluation'));
const ReviewQueue = lazy(() => import('./pages/ReviewQueue'));
const DatasetManagement = lazy(() => import('./pages/DatasetManagement'));
const About = lazy(() => import('./pages/About'));

function RouteLoader() {
  return (
    <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-12 flex items-center justify-center gap-2 text-sm text-slate-300">
      <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
      Loading module...
    </div>
  );
}

export default function App() {
  const [health, setHealth] = useState(null);
  const [loadingHealth, setLoadingHealth] = useState(true);
  const [healthError, setHealthError] = useState(null);

  const [datasets, setDatasets] = useState([]);
  const [loadingDatasets, setLoadingDatasets] = useState(true);
  const [selectedDatasetId, setSelectedDatasetId] = useState('');
  const [runningAnalysis, setRunningAnalysis] = useState(false);
  const [analysisMessage, setAnalysisMessage] = useState(null);
  const [analysisVersion, setAnalysisVersion] = useState(0);

  const refreshHealth = useCallback(async () => {
    setLoadingHealth(true);
    setHealthError(null);
    try {
      const data = await getHealth();
      setHealth(data);
    } catch (err) {
      setHealth(null);
      setHealthError(extractApiError(err));
    } finally {
      setLoadingHealth(false);
    }
  }, []);

  const refreshDatasets = useCallback(async () => {
    setLoadingDatasets(true);
    try {
      const res = await getDatasets();
      const list = res.data || [];
      setDatasets(list);
      setSelectedDatasetId((prev) => {
        if (prev && list.some((d) => d._id === prev)) return prev;
        return list[0]?._id || '';
      });
    } catch {
      setDatasets([]);
    } finally {
      setLoadingDatasets(false);
    }
  }, []);

  useEffect(() => {
    refreshHealth();
    refreshDatasets();
  }, [refreshHealth, refreshDatasets]);

  const handleRunAnalysis = useCallback(
    async (datasetId, options = {}) => {
      const targetId = datasetId || selectedDatasetId;
      if (!targetId) return;
      setRunningAnalysis(true);
      setHealthError(null);
      setAnalysisMessage(null);
      try {
        const res = await runFullAnalysis(targetId, options);
        await refreshDatasets();
        setAnalysisVersion((v) => v + 1);
        setAnalysisMessage(res.message || 'Full analysis completed.');
      } catch (err) {
        setHealthError(extractApiError(err));
      } finally {
        setRunningAnalysis(false);
      }
    },
    [selectedDatasetId, refreshDatasets]
  );

  return (
    <BrowserRouter>
      <Layout
        health={health}
        loadingHealth={loadingHealth}
        onRefreshHealth={refreshHealth}
        datasets={datasets}
        selectedDatasetId={selectedDatasetId}
        onSelectDataset={setSelectedDatasetId}
        onRunAnalysis={handleRunAnalysis}
        runningAnalysis={runningAnalysis}
        analysisMessage={analysisMessage}
        onClearAnalysisMessage={() => setAnalysisMessage(null)}
      >
        <Suspense fallback={<RouteLoader />}>
          <Routes>
            <Route
              path="/"
              element={
                <Dashboard
                  healthError={healthError}
                  datasets={datasets}
                  selectedDatasetId={selectedDatasetId}
                  onRunAnalysis={handleRunAnalysis}
                  runningAnalysis={runningAnalysis}
                  analysisVersion={analysisVersion}
                />
              }
            />
            <Route
              path="/network"
              element={
                <Network
                  datasets={datasets}
                  selectedDatasetId={selectedDatasetId}
                  analysisVersion={analysisVersion}
                />
              }
            />
            <Route
              path="/accounts"
              element={
                <Accounts
                  selectedDatasetId={selectedDatasetId}
                  analysisVersion={analysisVersion}
                />
              }
            />
            <Route
              path="/accounts/:accountId"
              element={
                <AccountDetails
                  selectedDatasetId={selectedDatasetId}
                  analysisVersion={analysisVersion}
                />
              }
            />
            <Route
              path="/clusters"
              element={
                <Clusters
                  selectedDatasetId={selectedDatasetId}
                  analysisVersion={analysisVersion}
                />
              }
            />
            <Route
              path="/evaluation"
              element={
                <Evaluation
                  selectedDatasetId={selectedDatasetId}
                  analysisVersion={analysisVersion}
                  onRunAnalysis={handleRunAnalysis}
                  runningAnalysis={runningAnalysis}
                />
              }
            />
            <Route
              path="/review-queue"
              element={
                <ReviewQueue
                  selectedDatasetId={selectedDatasetId}
                  analysisVersion={analysisVersion}
                />
              }
            />
            <Route
              path="/datasets"
              element={
                <DatasetManagement
                  datasets={datasets}
                  loadingDatasets={loadingDatasets}
                  selectedDatasetId={selectedDatasetId}
                  onSelectDataset={setSelectedDatasetId}
                  onRefreshDatasets={refreshDatasets}
                  onAnalysisCompleted={() => setAnalysisVersion((v) => v + 1)}
                />
              }
            />
            <Route path="/about" element={<About />} />
          </Routes>
        </Suspense>
      </Layout>
    </BrowserRouter>
  );
}
