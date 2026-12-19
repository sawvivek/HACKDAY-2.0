import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import Layout from './components/layout/Layout';
import Dashboard from './pages/Dashboard';
import Network from './pages/Network';
import DatasetManagement from './pages/DatasetManagement';
import About from './pages/About';
import { extractApiError, getDatasets, getHealth } from './services/api';

export default function App() {
  const [health, setHealth] = useState(null);
  const [loadingHealth, setLoadingHealth] = useState(true);
  const [healthError, setHealthError] = useState(null);

  const [datasets, setDatasets] = useState([]);
  const [loadingDatasets, setLoadingDatasets] = useState(true);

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
      setDatasets(res.data || []);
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

  return (
    <BrowserRouter>
      <Layout
        health={health}
        loadingHealth={loadingHealth}
        onRefreshHealth={refreshHealth}
      >
        <Routes>
          <Route
            path="/"
            element={
              <Dashboard
                health={health}
                healthError={healthError}
                datasets={datasets}
                loadingDatasets={loadingDatasets}
              />
            }
          />
          <Route
            path="/network"
            element={
              <Network
                datasets={datasets}
                onRefreshDatasets={refreshDatasets}
              />
            }
          />
          <Route
            path="/datasets"
            element={
              <DatasetManagement
                datasets={datasets}
                loadingDatasets={loadingDatasets}
                onRefreshDatasets={refreshDatasets}
              />
            }
          />
          <Route path="/about" element={<About />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}
