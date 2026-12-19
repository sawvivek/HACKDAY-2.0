import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import Layout from './components/layout/Layout';
import Dashboard from './pages/Dashboard';
import Network from './pages/Network';
import Accounts from './pages/Accounts';
import AccountDetails from './pages/AccountDetails';
import Clusters from './pages/Clusters';
import Evaluation from './pages/Evaluation';
import ReviewQueue from './pages/ReviewQueue';
import DatasetManagement from './pages/DatasetManagement';
import About from './pages/About';
import {
  extractApiError,
  getDatasets,
  getHealth,
  runFullAnalysis,
} from './services/api';

export default function App() {
  const [health, setHealth] = useState(null);
  const [loadingHealth, setLoadingHealth] = useState(true);
  const [healthError, setHealthError] = useState(null);

  const [datasets, setDatasets] = useState([]);
  const [loadingDatasets, setLoadingDatasets] = useState(true);
  const [selectedDatasetId, setSelectedDatasetId] = useState('');
  const [runningAnalysis, setRunningAnalysis] = useState(false);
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
    async (datasetId) => {
      const targetId = datasetId || selectedDatasetId;
      if (!targetId) return;
      setRunningAnalysis(true);
      setHealthError(null);
      try {
        await runFullAnalysis(targetId);
        await refreshDatasets();
        setAnalysisVersion((v) => v + 1);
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
      >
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
      </Layout>
    </BrowserRouter>
  );
}
