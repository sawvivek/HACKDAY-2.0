import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Network as NetworkIcon } from 'lucide-react';
import GraphFilters from '../components/graph/GraphFilters';
import NetworkGraph from '../components/graph/NetworkGraph';
import NodeDetails from '../components/graph/NodeDetails';
import {
  extractApiError,
  getAccountDetails,
  getAccountNetwork,
  getNetworkGraph,
  runFeatureExtraction,
} from '../services/api';

export default function Network({ datasets, onRefreshDatasets }) {
  const [filters, setFilters] = useState({
    datasetId: '',
    search: '',
    focusAccountId: '',
    bank: '',
    accountType: '',
    limit: 100,
    layout: 'cose',
  });

  const [graphData, setGraphData] = useState({
    nodes: [],
    edges: [],
    statistics: null,
    featuresExtracted: false,
  });
  const [loadingGraph, setLoadingGraph] = useState(false);
  const [extractingFeatures, setExtractingFeatures] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  const [selectedNodeId, setSelectedNodeId] = useState('');
  const [selectedEdge, setSelectedEdge] = useState(null);
  const [nodeDetail, setNodeDetail] = useState(null);
  const [nodeNetwork, setNodeNetwork] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  useEffect(() => {
    if (!filters.datasetId && datasets.length > 0) {
      setFilters((prev) => ({ ...prev, datasetId: datasets[0]._id }));
    }
  }, [datasets, filters.datasetId]);

  const loadGraph = useCallback(async () => {
    if (!filters.datasetId) return;
    setLoadingGraph(true);
    setErrorMsg(null);
    try {
      const res = await getNetworkGraph({
        datasetId: filters.datasetId,
        bank: filters.bank || undefined,
        accountType: filters.accountType || undefined,
        focusAccountId: filters.focusAccountId || undefined,
        limit: filters.limit,
        hops: 1,
      });

      setGraphData({
        nodes: res.data?.nodes || [],
        edges: res.data?.edges || [],
        statistics: res.statistics || null,
        featuresExtracted: Boolean(res.featuresExtracted),
      });
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setLoadingGraph(false);
    }
  }, [
    filters.datasetId,
    filters.bank,
    filters.accountType,
    filters.focusAccountId,
    filters.limit,
  ]);

  useEffect(() => {
    loadGraph();
  }, [loadGraph]);

  const handleSelectNode = useCallback(
    async (accountId) => {
      setSelectedNodeId(accountId);
      setSelectedEdge(null);
      setLoadingDetail(true);
      try {
        const [detailRes, netRes] = await Promise.all([
          getAccountDetails(accountId, filters.datasetId),
          getAccountNetwork(accountId, { datasetId: filters.datasetId, hops: 1 }),
        ]);
        setNodeDetail(detailRes.data);
        setNodeNetwork(netRes.data);
      } catch (err) {
        setErrorMsg(extractApiError(err));
      } finally {
        setLoadingDetail(false);
      }
    },
    [filters.datasetId]
  );

  const handleSelectEdge = useCallback((edgeData) => {
    setSelectedNodeId('');
    setNodeDetail(null);
    setNodeNetwork(null);
    setSelectedEdge(edgeData);
  }, []);

  function handleApplySearch(e) {
    e.preventDefault();
    const cleaned = filters.search.trim().toUpperCase();
    if (!cleaned) return;
    setFilters((prev) => ({ ...prev, focusAccountId: cleaned }));
    handleSelectNode(cleaned);
  }

  function handleFocusAccount(accountId) {
    setFilters((prev) => ({
      ...prev,
      search: accountId,
      focusAccountId: accountId,
    }));
    handleSelectNode(accountId);
  }

  function handleResetFocus() {
    setFilters((prev) => ({ ...prev, search: '', focusAccountId: '' }));
  }

  async function handleRunFeatures() {
    if (!filters.datasetId) return;
    setExtractingFeatures(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await runFeatureExtraction(filters.datasetId);
      setStatusMsg(res.message);
      await loadGraph();
      if (selectedNodeId) {
        await handleSelectNode(selectedNodeId);
      }
      await onRefreshDatasets?.();
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setExtractingFeatures(false);
    }
  }

  if (datasets.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-700 bg-[#0b1324] p-10 text-center">
        <NetworkIcon className="h-10 w-10 text-cyan-400 mx-auto" />
        <h3 className="mt-3 text-base font-semibold text-white">
          No Datasets Available for Graph Visualization
        </h3>
        <p className="mt-1 text-sm text-slate-400">
          Generate a synthetic dataset in Dataset Management first to build and explore the transaction network.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {errorMsg && (
        <div className="p-3.5 rounded-xl border border-red-500/40 bg-red-500/10 text-red-200 text-xs flex items-center gap-2">
          <AlertCircle className="h-4 w-4 text-red-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {statusMsg && (
        <div className="p-3.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-200 text-xs flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      <GraphFilters
        datasets={datasets}
        filters={filters}
        onChangeFilters={setFilters}
        onApplySearch={handleApplySearch}
        onResetFocus={handleResetFocus}
        onRunFeatures={handleRunFeatures}
        extractingFeatures={extractingFeatures}
        featuresExtracted={graphData.featuresExtracted}
      />

      {graphData.statistics && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <div className="rounded-lg border border-slate-800 bg-[#0b1324] px-4 py-2.5">
            <p className="text-[11px] text-slate-400">Total Nodes / Edges</p>
            <p className="text-sm font-bold text-white mt-0.5">
              {graphData.statistics.nodeCount} /{' '}
              {graphData.statistics.edgeCount.toLocaleString()}
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#0b1324] px-4 py-2.5">
            <p className="text-[11px] text-slate-400">Unique Directed Pairs</p>
            <p className="text-sm font-bold text-white mt-0.5">
              {graphData.statistics.aggregatedEdgeCount.toLocaleString()}
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#0b1324] px-4 py-2.5">
            <p className="text-[11px] text-slate-400">Cross-Bank Ratio</p>
            <p className="text-sm font-bold text-cyan-300 mt-0.5">
              {Math.round(graphData.statistics.crossBankRatio * 100)}%
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#0b1324] px-4 py-2.5">
            <p className="text-[11px] text-slate-400">Total Graph Volume</p>
            <p className="text-sm font-bold text-white mt-0.5">
              ${Math.round(graphData.statistics.totalVolume).toLocaleString()}
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#0b1324] px-4 py-2.5">
            <p className="text-[11px] text-slate-400">Connected Components</p>
            <p className="text-sm font-bold text-white mt-0.5">
              {graphData.statistics.connectedComponentCount}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 relative">
          {loadingGraph && (
            <div className="absolute inset-0 z-10 bg-[#060b16]/75 backdrop-blur-xs rounded-xl flex items-center justify-center text-sm text-cyan-300">
              Building directed graph view...
            </div>
          )}
          <NetworkGraph
            nodes={graphData.nodes}
            edges={graphData.edges}
            layoutName={filters.layout}
            focusAccountId={filters.focusAccountId}
            selectedNodeId={selectedNodeId}
            onSelectNode={handleSelectNode}
            onSelectEdge={handleSelectEdge}
          />
        </div>

        <div>
          <NodeDetails
            selectedNode={selectedNodeId}
            selectedEdge={selectedEdge}
            nodeDetail={nodeDetail}
            nodeNetwork={nodeNetwork}
            loadingDetail={loadingDetail}
            onFocusAccount={handleFocusAccount}
            onRunFeatures={handleRunFeatures}
            extractingFeatures={extractingFeatures}
          />
        </div>
      </div>
    </div>
  );
}
