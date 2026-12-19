import axios from 'axios';

const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? '/api' : 'http://localhost:5000/api');

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export function extractApiError(error) {
  if (error.response?.data?.error?.message) {
    const details = error.response.data.error.details;
    if (Array.isArray(details) && details.length > 0) {
      const formatted = details
        .map((d) => (typeof d === 'string' ? d : `${d.path}: ${d.message}`))
        .join('; ');
      return `${error.response.data.error.message} (${formatted})`;
    }
    return error.response.data.error.message;
  }
  if (error.code === 'ERR_NETWORK') {
    return `Cannot reach NetraGraph backend at ${API_BASE_URL}. Ensure Express server is running on port 5000.`;
  }
  return error.message || 'An unexpected API error occurred.';
}

export async function getHealth() {
  const { data } = await apiClient.get('/health');
  return data;
}

export async function generateDataset(payload) {
  const { data } = await apiClient.post('/datasets/generate', payload);
  return data;
}

export async function appendDatasetData(id, payload) {
  const { data } = await apiClient.post(`/datasets/${id}/append`, payload);
  return data;
}

export async function getDatasets() {
  const { data } = await apiClient.get('/datasets');
  return data;
}

export async function getDatasetById(id) {
  const { data } = await apiClient.get(`/datasets/${id}`);
  return data;
}

export async function deleteDataset(id) {
  const { data } = await apiClient.delete(`/datasets/${id}`);
  return data;
}

export async function runFullAnalysis(datasetId, options = {}) {
  const { data } = await apiClient.post('/analysis/run', {
    datasetId,
    ...options,
  });
  return data;
}

export async function runFeatureExtraction(datasetId) {
  const { data } = await apiClient.post('/analysis/features/run', { datasetId });
  return data;
}

export async function getDashboardSummary(datasetId) {
  const { data } = await apiClient.get('/analysis/summary', {
    params: datasetId ? { datasetId } : {},
  });
  return data;
}

export async function getPredictions(params = {}) {
  const { data } = await apiClient.get('/analysis/predictions', { params });
  return data;
}

export async function getClusters(datasetId) {
  const { data } = await apiClient.get('/analysis/clusters', {
    params: datasetId ? { datasetId } : {},
  });
  return data;
}

export async function getClusterDetails(clusterId, datasetId) {
  const { data } = await apiClient.get(`/analysis/clusters/${clusterId}`, {
    params: datasetId ? { datasetId } : {},
  });
  return data;
}

export async function getDetailedAccountAnalysis(accountId, datasetId) {
  const { data } = await apiClient.get(`/analysis/account/${accountId}`, {
    params: datasetId ? { datasetId } : {},
  });
  return data;
}

export async function getNetworkGraph(params = {}) {
  const { data } = await apiClient.get('/analysis/network', { params });
  return data;
}

export async function getFeatures(params = {}) {
  const { data } = await apiClient.get('/analysis/features', { params });
  return data;
}

export async function queryPaths(params = {}) {
  const { data } = await apiClient.get('/analysis/paths', { params });
  return data;
}

export async function getAccounts(params = {}) {
  const { data } = await apiClient.get('/accounts', { params });
  return data;
}

export async function getAccountDetails(accountId, datasetId) {
  const { data } = await apiClient.get(`/accounts/${accountId}`, {
    params: datasetId ? { datasetId } : {},
  });
  return data;
}

export async function getAccountNetwork(accountId, params = {}) {
  const { data } = await apiClient.get(`/accounts/${accountId}/network`, {
    params,
  });
  return data;
}

export async function getAccountTransactions(accountId, params = {}) {
  const { data } = await apiClient.get(`/accounts/${accountId}/transactions`, {
    params,
  });
  return data;
}

export async function getEvaluationMetrics(datasetId) {
  const { data } = await apiClient.get('/evaluation/metrics', {
    params: datasetId ? { datasetId } : {},
  });
  return data;
}

export function getExportCsvUrl(resource, datasetId) {
  const query = datasetId ? `?datasetId=${encodeURIComponent(datasetId)}` : '';
  return `${API_BASE_URL}/export/${resource}${query}`;
}

export default apiClient;
