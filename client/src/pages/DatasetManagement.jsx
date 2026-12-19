import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Download,
  Eye,
  Loader2,
  Play,
  PlusCircle,
  Trash2,
} from 'lucide-react';
import {
  deleteDataset,
  extractApiError,
  generateDataset,
  getDatasetById,
  getExportCsvUrl,
  runFullAnalysis,
} from '../services/api';

export default function DatasetManagement({
  datasets,
  loadingDatasets,
  selectedDatasetId,
  onSelectDataset,
  onRefreshDatasets,
  onAnalysisCompleted,
}) {
  const [form, setForm] = useState({
    name: 'NetraGraph Sim Run #2',
    seed: 'netragraph-2026',
    accountCount: 800,
    transactionCount: 10000,
    simulationDays: 30,
    structuringThreshold: 10000,
  });

  const [generating, setGenerating] = useState(false);
  const [selectedDataset, setSelectedDataset] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [analyzingId, setAnalyzingId] = useState(null);
  const [statusMsg, setStatusMsg] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  async function handleGenerate(e) {
    e.preventDefault();
    setGenerating(true);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      const res = await generateDataset({
        name: form.name,
        seed: form.seed,
        accountCount: Number(form.accountCount),
        transactionCount: Number(form.transactionCount),
        simulationDays: Number(form.simulationDays),
        structuringThreshold: Number(form.structuringThreshold),
      });

      setStatusMsg(
        `Generated "${res.data.name}" (${res.data.counts.accounts} accounts, ${res.data.counts.transactions} transactions) in MongoDB.`
      );
      onSelectDataset?.(res.data._id);
      await onRefreshDatasets();
      await handleInspect(res.data._id);
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setGenerating(false);
    }
  }

  async function handleInspect(id) {
    setLoadingDetails(true);
    setErrorMsg(null);
    try {
      const res = await getDatasetById(id);
      setSelectedDataset(res.data);
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setLoadingDetails(false);
    }
  }

  async function handleConfirmDelete(id) {
    setDeletingId(id);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await deleteDataset(id);
      setStatusMsg(res.message || 'Dataset deleted.');
      setConfirmDeleteId(null);
      if (selectedDataset?._id === id) {
        setSelectedDataset(null);
      }
      await onRefreshDatasets();
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setDeletingId(null);
    }
  }

  async function handleRunCompleteAnalysis(id) {
    setAnalyzingId(id);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await runFullAnalysis(id);
      setStatusMsg(res.message);
      onSelectDataset?.(id);
      await onRefreshDatasets();
      onAnalysisCompleted?.();
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setAnalyzingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div className="p-4 rounded-xl border border-red-500/40 bg-red-500/10 text-red-200 text-sm flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {statusMsg && (
        <div className="p-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-200 text-sm flex items-start gap-3">
          <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
          <span>{statusMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <form
          onSubmit={handleGenerate}
          className="rounded-xl border border-slate-800 bg-[#0b1324] p-5 space-y-4"
        >
          <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
            <PlusCircle className="h-5 w-5 text-cyan-400" />
            <h3 className="text-base font-semibold text-white">
              Generate Synthetic Dataset
            </h3>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Simulation Name
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-lg bg-[#070d1a] border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-400"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Random Seed
              </label>
              <input
                type="text"
                value={form.seed}
                onChange={(e) => setForm({ ...form, seed: e.target.value })}
                className="w-full rounded-lg bg-[#070d1a] border border-slate-700 px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-cyan-400"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Simulated Days
              </label>
              <input
                type="number"
                min={7}
                max={90}
                value={form.simulationDays}
                onChange={(e) =>
                  setForm({ ...form, simulationDays: e.target.value })
                }
                className="w-full rounded-lg bg-[#070d1a] border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-400"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Accounts (100–2000)
              </label>
              <input
                type="number"
                min={100}
                max={2000}
                value={form.accountCount}
                onChange={(e) =>
                  setForm({ ...form, accountCount: e.target.value })
                }
                className="w-full rounded-lg bg-[#070d1a] border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-400"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Transactions (500–30000)
              </label>
              <input
                type="number"
                min={500}
                max={30000}
                value={form.transactionCount}
                onChange={(e) =>
                  setForm({ ...form, transactionCount: e.target.value })
                }
                className="w-full rounded-lg bg-[#070d1a] border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-400"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Illustrative Structuring Threshold ($)
            </label>
            <input
              type="number"
              min={1000}
              max={100000}
              value={form.structuringThreshold}
              onChange={(e) =>
                setForm({ ...form, structuringThreshold: e.target.value })
              }
              className="w-full rounded-lg bg-[#070d1a] border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-cyan-400"
              required
            />
          </div>

          <button
            type="submit"
            disabled={generating}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm transition disabled:opacity-50 cursor-pointer"
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating &amp; Persisting...
              </>
            ) : (
              <>
                <Database className="h-4 w-4" />
                Generate &amp; Save to MongoDB
              </>
            )}
          </button>
        </form>

        <div className="xl:col-span-2 rounded-xl border border-slate-800 bg-[#0b1324] p-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
            <h3 className="text-base font-semibold text-white">
              Generated Dataset History ({datasets.length})
            </h3>
            <button
              type="button"
              onClick={onRefreshDatasets}
              disabled={loadingDatasets}
              className="text-xs px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer"
            >
              Refresh List
            </button>
          </div>

          {loadingDatasets ? (
            <div className="py-12 text-center text-sm text-slate-400">
              Loading datasets from MongoDB...
            </div>
          ) : datasets.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              No synthetic datasets stored yet. Use the form on the left to create one.
            </div>
          ) : (
            <div className="space-y-3">
              {datasets.map((ds) => {
                const isActive = ds._id === selectedDatasetId;
                return (
                  <div
                    key={ds._id}
                    className={`p-4 rounded-xl border bg-[#070d1a] space-y-3 ${
                      isActive ? 'border-cyan-500/50' : 'border-slate-800'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-semibold text-white text-sm">
                            {ds.name}
                          </h4>
                          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 text-cyan-300">
                            seed: {ds.seed}
                          </span>
                          <span
                            className={`text-[11px] px-2 py-0.5 rounded font-medium ${
                              ds.analysisStatus === 'COMPLETED'
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {ds.analysisStatus}
                          </span>
                          {isActive && (
                            <span className="text-[11px] px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300">
                              Active
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 mt-1">
                          {ds.counts.accounts} accounts • {ds.counts.transactions}{' '}
                          transactions • {ds.counts.suspiciousNetworks} suspicious
                          networks ({ds.counts.suspiciousAccounts} planted accts) •{' '}
                          {ds.counts.legitimateHubs} legitimate hubs
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleRunCompleteAnalysis(ds._id)}
                          disabled={analyzingId === ds._id}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan-500 hover:bg-cyan-400 text-slate-950 disabled:opacity-50 cursor-pointer"
                        >
                          {analyzingId === ds._id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Play className="h-3.5 w-3.5" />
                          )}
                          {analyzingId === ds._id
                            ? 'Analyzing...'
                            : ds.analysisStatus === 'COMPLETED'
                              ? 'Re-run Analysis'
                              : 'Run Analysis'}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleInspect(ds._id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-500/15 hover:bg-blue-500/25 text-blue-300 border border-blue-500/30 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Inspect
                        </button>

                        {confirmDeleteId === ds._id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleConfirmDelete(ds._id)}
                              disabled={deletingId === ds._id}
                              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-red-600 hover:bg-red-500 text-white cursor-pointer"
                            >
                              {deletingId === ds._id ? 'Deleting...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2.5 py-1.5 rounded-lg text-xs bg-slate-800 text-slate-300 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(ds._id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-red-500/10 hover:bg-red-500/20 text-red-300 border border-red-500/30 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/70">
                      <span className="text-[11px] text-slate-500 mr-1">
                        Exports:
                      </span>
                      <a
                        href={getExportCsvUrl('accounts', ds._id)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200"
                      >
                        <Download className="h-3 w-3" />
                        Accounts CSV
                      </a>
                      <a
                        href={getExportCsvUrl('transactions', ds._id)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200"
                      >
                        <Download className="h-3 w-3" />
                        Transactions CSV
                      </a>
                      {ds.analysisStatus !== 'NOT_RUN' && (
                        <a
                          href={getExportCsvUrl('features', ds._id)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-cyan-200"
                        >
                          <Download className="h-3 w-3" />
                          Features CSV
                        </a>
                      )}
                      {ds.analysisStatus === 'COMPLETED' && (
                        <>
                          <a
                            href={getExportCsvUrl('predictions', ds._id)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-cyan-200"
                          >
                            <Download className="h-3 w-3" />
                            Predictions CSV
                          </a>
                          <a
                            href={getExportCsvUrl('evaluation', ds._id)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-emerald-200"
                          >
                            <Download className="h-3 w-3" />
                            Evaluation CSV
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {loadingDetails && (
        <div className="p-6 rounded-xl border border-slate-800 bg-[#0b1324] text-sm text-slate-300">
          Loading dataset sample records...
        </div>
      )}

      {selectedDataset && !loadingDetails && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-5">
            <h4 className="text-sm font-semibold text-white mb-3">
              Sample Accounts (Visible Bank Fields Only)
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2 pr-3">Account ID</th>
                    <th className="py-2 pr-3">Bank</th>
                    <th className="py-2 pr-3">Type</th>
                    <th className="py-2">Open Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {(selectedDataset.sampleAccounts || []).map((acc) => (
                    <tr key={acc.accountId} className="text-slate-200">
                      <td className="py-2 pr-3 font-mono text-cyan-300">
                        {acc.accountId}
                      </td>
                      <td className="py-2 pr-3">{acc.bank}</td>
                      <td className="py-2 pr-3">{acc.accountType}</td>
                      <td className="py-2 text-slate-400">
                        {new Date(acc.openDate).toISOString().slice(0, 10)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-5">
            <h4 className="text-sm font-semibold text-white mb-3">
              Sample Transactions (Earliest Chronological Edges)
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2 pr-3">Txn ID</th>
                    <th className="py-2 pr-3">Flow</th>
                    <th className="py-2 pr-3">Amount</th>
                    <th className="py-2">Channel</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {(selectedDataset.sampleTransactions || []).map((txn) => (
                    <tr key={txn.transactionId} className="text-slate-200">
                      <td className="py-2 pr-3 font-mono text-cyan-300">
                        {txn.transactionId}
                      </td>
                      <td className="py-2 pr-3 font-mono">
                        {txn.fromAccount} → {txn.toAccount}
                      </td>
                      <td className="py-2 pr-3 font-medium">
                        ${txn.amount.toLocaleString()}
                      </td>
                      <td className="py-2 text-slate-400">{txn.channel}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
