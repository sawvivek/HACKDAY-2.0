import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Download,
  Eye,
  Layers,
  Loader2,
  Play,
  Plus,
  PlusCircle,
  Trash2,
} from 'lucide-react';
import {
  appendDatasetData,
  deleteDataset,
  extractApiError,
  generateDataset,
  getDatasetById,
  getExportCsvUrl,
  runFullAnalysis,
} from '../services/api';

const BANKS = [
  'Bank Alpha',
  'Bank Beta',
  'Bank Gamma',
  'Bank Delta',
  'Bank Epsilon',
];
const ACCOUNT_TYPES = ['Individual', 'Merchant', 'Payroll', 'Utility', 'Gateway'];
const CHANNELS = ['WIRE', 'ACH', 'IMPS', 'UPI', 'CARD', 'INTERNAL'];
const SUSPICIOUS_PATTERNS = [
  { value: 'NONE', label: 'None (Normal Traffic Only)' },
  { value: 'FAN_IN_FAN_OUT', label: 'Fan-In / Fan-Out Hub' },
  { value: 'LAYERING_CHAIN', label: 'Cross-Bank Layering Chain' },
  { value: 'CIRCULAR_FLOW', label: 'Circular Flow Loop' },
  { value: 'STRUCTURING', label: 'Structuring Burst' },
  { value: 'DORMANT_ACTIVE', label: 'Dormant-Then-Active Burst' },
  { value: 'CROSS_BANK_HOPPING', label: 'Rapid Cross-Bank Hopping' },
];

export default function DatasetManagement({
  datasets,
  loadingDatasets,
  selectedDatasetId,
  onSelectDataset,
  onRefreshDatasets,
  onAnalysisCompleted,
}) {
  const [studioMode, setStudioMode] = useState(
    datasets.length > 0 ? 'append' : 'create'
  );
  const [form, setForm] = useState({
    name: `NetraGraph Sim Run #${datasets.length + 1}`,
    seed: 'netragraph-2026',
    accountCount: 800,
    transactionCount: 10000,
    simulationDays: 30,
    structuringThreshold: 10000,
  });

  const [appendForm, setAppendForm] = useState({
    targetDatasetId: selectedDatasetId || datasets[0]?._id || '',
    addAccounts: 50,
    addTransactions: 500,
    addSuspiciousPattern: 'NONE',
    autoAnalyze: true,
    includeCustomAccount: false,
    customBank: 'Bank Alpha',
    customAccountType: 'Individual',
    includeCustomTxn: false,
    fromAccount: '',
    toAccount: '',
    customAmount: 8500,
    customChannel: 'WIRE',
  });

  const [generating, setGenerating] = useState(false);
  const [appending, setAppending] = useState(false);
  const [selectedDataset, setSelectedDataset] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [analyzingId, setAnalyzingId] = useState(null);
  const [statusMsg, setStatusMsg] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  useEffect(() => {
    if (datasets.length === 0) {
      setStudioMode('create');
      return;
    }
    setAppendForm((prev) => {
      const stillValid = datasets.some((d) => d._id === prev.targetDatasetId);
      const nextTarget =
        selectedDatasetId && datasets.some((d) => d._id === selectedDatasetId)
          ? selectedDatasetId
          : stillValid
            ? prev.targetDatasetId
            : datasets[0]._id;
      return nextTarget !== prev.targetDatasetId
        ? { ...prev, targetDatasetId: nextTarget }
        : prev;
    });
  }, [datasets, selectedDatasetId]);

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
        `Generated "${res.data.name}" (${res.data.counts.accounts} accounts, ${res.data.counts.transactions} transactions) in MongoDB. Studio switched to "Add to Same Dataset" if you want to append more data.`
      );
      onSelectDataset?.(res.data._id);
      setAppendForm((prev) => ({ ...prev, targetDatasetId: res.data._id }));
      setStudioMode('append');
      await onRefreshDatasets();
      await handleInspect(res.data._id);
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setGenerating(false);
    }
  }

  async function handleAppend(e) {
    e.preventDefault();
    const targetId = appendForm.targetDatasetId || selectedDatasetId;
    if (!targetId) {
      setErrorMsg('Select an existing dataset first.');
      return;
    }

    setAppending(true);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      const payload = {
        addAccounts: Number(appendForm.addAccounts) || 0,
        addTransactions: Number(appendForm.addTransactions) || 0,
        addSuspiciousPattern: appendForm.addSuspiciousPattern || 'NONE',
        autoAnalyze: Boolean(appendForm.autoAnalyze),
      };

      if (appendForm.includeCustomAccount) {
        payload.customAccount = {
          bank: appendForm.customBank,
          accountType: appendForm.customAccountType,
        };
      }

      if (appendForm.includeCustomTxn) {
        payload.customTransaction = {
          fromAccount: appendForm.fromAccount.trim().toUpperCase(),
          toAccount: appendForm.toAccount.trim().toUpperCase(),
          amount: Number(appendForm.customAmount),
          channel: appendForm.customChannel,
        };
      }

      const res = await appendDatasetData(targetId, payload);
      setStatusMsg(res.message);
      onSelectDataset?.(targetId);
      await onRefreshDatasets();
      if (appendForm.autoAnalyze) {
        onAnalysisCompleted?.();
      }
      await handleInspect(targetId);
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setAppending(false);
    }
  }

  function handleTargetCardForAppend(id) {
    onSelectDataset?.(id);
    setAppendForm((prev) => ({ ...prev, targetDatasetId: id }));
    setStudioMode('append');
    setErrorMsg(null);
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
        <div className="p-4 rounded-2xl glass-card border-red-400/40 bg-red-500/10 text-red-200 text-sm flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-red-300 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {statusMsg && (
        <div className="p-4 rounded-2xl glass-card border-emerald-400/40 bg-emerald-500/10 text-emerald-100 text-sm flex items-start gap-3">
          <CheckCircle2 className="h-5 w-5 text-emerald-300 shrink-0 mt-0.5" />
          <span>{statusMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-white/10 pb-3">
            <PlusCircle className="h-5 w-5 text-cyan-300" />
            <h3 className="text-base font-semibold text-white">
              Dataset Studio
            </h3>
          </div>

          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-full glass-subcard text-xs font-medium">
            <button
              type="button"
              disabled={datasets.length === 0}
              onClick={() => setStudioMode('append')}
              className={`px-3 py-1.5 rounded-full transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                studioMode === 'append'
                  ? 'btn-glow font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Add to Same Dataset
            </button>
            <button
              type="button"
              onClick={() => setStudioMode('create')}
              className={`px-3 py-1.5 rounded-full transition cursor-pointer ${
                studioMode === 'create'
                  ? 'btn-glow font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Create New Dataset
            </button>
          </div>

          {studioMode === 'append' && datasets.length > 0 ? (
            <form onSubmit={handleAppend} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-200 mb-1">
                  Target Existing Dataset
                </label>
                <select
                  value={appendForm.targetDatasetId}
                  onChange={(e) => {
                    setAppendForm({
                      ...appendForm,
                      targetDatasetId: e.target.value,
                    });
                    onSelectDataset?.(e.target.value);
                  }}
                  aria-label="Target Existing Dataset"
                  className="w-full glass-input rounded-xl px-3 py-2 text-xs"
                >
                  {datasets.map((ds) => (
                    <option key={ds._id} value={ds._id} className="bg-[#09122e]">
                      {ds.name} ({ds.counts.accounts} accts • {ds.counts.transactions} txns)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-200 mb-1">
                    + Add Accounts (0–1000)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    value={appendForm.addAccounts}
                    onChange={(e) =>
                      setAppendForm({
                        ...appendForm,
                        addAccounts: e.target.value,
                      })
                    }
                    className="w-full glass-input rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-200 mb-1">
                    + Add Txns (0–15000)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={15000}
                    value={appendForm.addTransactions}
                    onChange={(e) =>
                      setAppendForm({
                        ...appendForm,
                        addTransactions: e.target.value,
                      })
                    }
                    className="w-full glass-input rounded-xl px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-200 mb-1">
                  Optional Planted Suspicious Ring
                </label>
                <select
                  value={appendForm.addSuspiciousPattern}
                  onChange={(e) =>
                    setAppendForm({
                      ...appendForm,
                      addSuspiciousPattern: e.target.value,
                    })
                  }
                  className="w-full glass-input rounded-xl px-3 py-2 text-xs"
                >
                  {SUSPICIOUS_PATTERNS.map((pat) => (
                    <option
                      key={pat.value}
                      value={pat.value}
                      className="bg-[#09122e]"
                    >
                      {pat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-3 rounded-xl glass-subcard space-y-2.5 text-xs">
                <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={appendForm.includeCustomAccount}
                    onChange={(e) =>
                      setAppendForm({
                        ...appendForm,
                        includeCustomAccount: e.target.checked,
                      })
                    }
                    className="rounded border-white/20"
                  />
                  <span>Also add a specific custom account</span>
                </label>
                {appendForm.includeCustomAccount && (
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={appendForm.customBank}
                      onChange={(e) =>
                        setAppendForm({
                          ...appendForm,
                          customBank: e.target.value,
                        })
                      }
                      className="glass-input rounded-lg px-2.5 py-1.5 text-xs"
                    >
                      {BANKS.map((b) => (
                        <option key={b} value={b} className="bg-[#09122e]">
                          {b}
                        </option>
                      ))}
                    </select>
                    <select
                      value={appendForm.customAccountType}
                      onChange={(e) =>
                        setAppendForm({
                          ...appendForm,
                          customAccountType: e.target.value,
                        })
                      }
                      className="glass-input rounded-lg px-2.5 py-1.5 text-xs"
                    >
                      {ACCOUNT_TYPES.map((t) => (
                        <option key={t} value={t} className="bg-[#09122e]">
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={appendForm.includeCustomTxn}
                    onChange={(e) =>
                      setAppendForm({
                        ...appendForm,
                        includeCustomTxn: e.target.checked,
                      })
                    }
                    className="rounded border-white/20"
                  />
                  <span>Also add a specific custom transfer</span>
                </label>
                {appendForm.includeCustomTxn && (
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="From (e.g. ACC00001)"
                      value={appendForm.fromAccount}
                      onChange={(e) =>
                        setAppendForm({
                          ...appendForm,
                          fromAccount: e.target.value,
                        })
                      }
                      className="glass-input rounded-lg px-2.5 py-1.5 text-xs font-mono"
                      required
                    />
                    <input
                      type="text"
                      placeholder="To (e.g. ACC00002)"
                      value={appendForm.toAccount}
                      onChange={(e) =>
                        setAppendForm({
                          ...appendForm,
                          toAccount: e.target.value,
                        })
                      }
                      className="glass-input rounded-lg px-2.5 py-1.5 text-xs font-mono"
                      required
                    />
                    <input
                      type="number"
                      min={1}
                      step="any"
                      placeholder="Amount ($)"
                      value={appendForm.customAmount}
                      onChange={(e) =>
                        setAppendForm({
                          ...appendForm,
                          customAmount: e.target.value,
                        })
                      }
                      className="glass-input rounded-lg px-2.5 py-1.5 text-xs font-mono"
                      required
                    />
                    <select
                      value={appendForm.customChannel}
                      onChange={(e) =>
                        setAppendForm({
                          ...appendForm,
                          customChannel: e.target.value,
                        })
                      }
                      className="glass-input rounded-lg px-2.5 py-1.5 text-xs"
                    >
                      {CHANNELS.map((c) => (
                        <option key={c} value={c} className="bg-[#09122e]">
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={appendForm.autoAnalyze}
                  onChange={(e) =>
                    setAppendForm({
                      ...appendForm,
                      autoAnalyze: e.target.checked,
                    })
                  }
                  className="rounded border-white/20"
                />
                <span>Auto re-run analysis pipeline after appending</span>
              </label>

              <button
                type="submit"
                disabled={appending}
                className="w-full btn-glow inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full font-semibold text-sm disabled:opacity-50 cursor-pointer"
              >
                {appending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Appending Data...
                  </>
                ) : (
                  <>
                    <Layers className="h-4 w-4" />
                    {appendForm.autoAnalyze
                      ? 'Append & Re-run Analysis'
                      : 'Append Data to Same Dataset'}
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleGenerate} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-200 mb-1">
                  Simulation Name
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full glass-input rounded-xl px-3.5 py-2 text-sm"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-200 mb-1">
                    Random Seed
                  </label>
                  <input
                    type="text"
                    value={form.seed}
                    onChange={(e) => setForm({ ...form, seed: e.target.value })}
                    className="w-full glass-input rounded-xl px-3.5 py-2 text-sm font-mono"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-200 mb-1">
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
                    className="w-full glass-input rounded-xl px-3.5 py-2 text-sm"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-200 mb-1">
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
                    className="w-full glass-input rounded-xl px-3.5 py-2 text-sm"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-200 mb-1">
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
                    className="w-full glass-input rounded-xl px-3.5 py-2 text-sm"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-200 mb-1">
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
                  className="w-full glass-input rounded-xl px-3.5 py-2 text-sm"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={generating}
                className="w-full btn-glow inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full font-semibold text-sm disabled:opacity-50 cursor-pointer"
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
          )}
        </div>

        <div className="xl:col-span-2 glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
            <h3 className="text-base font-semibold text-white">
              Generated Dataset History ({datasets.length})
            </h3>
            <button
              type="button"
              onClick={onRefreshDatasets}
              disabled={loadingDatasets}
              className="btn-glass text-xs px-3.5 py-1.5 rounded-full cursor-pointer"
            >
              Refresh List
            </button>
          </div>

          {loadingDatasets ? (
            <div className="py-12 text-center text-sm text-slate-300">
              Loading datasets from MongoDB...
            </div>
          ) : datasets.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-300/80">
              No synthetic datasets stored yet. Use the form on the left to create one.
            </div>
          ) : (
            <div className="space-y-3">
              {datasets.map((ds) => {
                const isActive = ds._id === selectedDatasetId;
                return (
                  <div
                    key={ds._id}
                    className={`p-4 rounded-2xl glass-subcard space-y-3 ${
                      isActive ? 'border-cyan-300/45 shadow-[0_0_18px_rgba(56,189,248,0.12)]' : ''
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-semibold text-white text-sm">
                            {ds.name}
                          </h4>
                          <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-white/10 text-cyan-300">
                            seed: {ds.seed}
                          </span>
                          <span
                            className={`text-[11px] px-2.5 py-0.5 rounded-full font-medium ${
                              ds.analysisStatus === 'COMPLETED'
                                ? 'bg-emerald-400/15 text-emerald-200 border border-emerald-400/30'
                                : 'bg-white/10 text-slate-200'
                            }`}
                          >
                            {ds.analysisStatus}
                          </span>
                          {isActive && (
                            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-cyan-400/20 text-cyan-200">
                              Active
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-300/80 mt-1">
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
                          className="btn-glow inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold disabled:opacity-50 cursor-pointer"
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
                          onClick={() => handleTargetCardForAppend(ds._id)}
                          className="btn-glass inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-cyan-200 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add Data
                        </button>

                        <button
                          type="button"
                          onClick={() => handleInspect(ds._id)}
                          className="btn-glass inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-blue-200 cursor-pointer"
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
                              className="px-3 py-1.5 rounded-full text-xs font-semibold bg-red-600 hover:bg-red-500 text-white cursor-pointer"
                            >
                              {deletingId === ds._id ? 'Deleting...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="btn-glass px-3 py-1.5 rounded-full text-xs cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(ds._id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-red-500/15 hover:bg-red-500/25 text-red-200 border border-red-400/35 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
                      <span className="text-[11px] text-slate-400 mr-1">
                        Exports:
                      </span>
                      <a
                        href={getExportCsvUrl('accounts', ds._id)}
                        className="btn-glass inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px]"
                      >
                        <Download className="h-3 w-3" />
                        Accounts CSV
                      </a>
                      <a
                        href={getExportCsvUrl('transactions', ds._id)}
                        className="btn-glass inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px]"
                      >
                        <Download className="h-3 w-3" />
                        Transactions CSV
                      </a>
                      {ds.analysisStatus !== 'NOT_RUN' && (
                        <a
                          href={getExportCsvUrl('features', ds._id)}
                          className="btn-glass inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] text-cyan-200"
                        >
                          <Download className="h-3 w-3" />
                          Features CSV
                        </a>
                      )}
                      {ds.analysisStatus === 'COMPLETED' && (
                        <>
                          <a
                            href={getExportCsvUrl('predictions', ds._id)}
                            className="btn-glass inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] text-cyan-200"
                          >
                            <Download className="h-3 w-3" />
                            Predictions CSV
                          </a>
                          <a
                            href={getExportCsvUrl('evaluation', ds._id)}
                            className="btn-glass inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] text-emerald-200"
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
        <div className="glass-card rounded-2xl p-6 text-sm text-slate-200">
          Loading dataset sample records...
        </div>
      )}

      {selectedDataset && !loadingDetails && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="glass-card rounded-2xl p-5">
            <h4 className="text-sm font-semibold text-white mb-3">
              Sample Accounts (Visible Bank Fields Only)
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-slate-300 border-b border-white/10">
                  <tr>
                    <th className="py-2 pr-3">Account ID</th>
                    <th className="py-2 pr-3">Bank</th>
                    <th className="py-2 pr-3">Type</th>
                    <th className="py-2">Open Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {(selectedDataset.sampleAccounts || []).map((acc) => (
                    <tr key={acc.accountId} className="text-slate-100">
                      <td className="py-2 pr-3 font-mono text-cyan-300">
                        {acc.accountId}
                      </td>
                      <td className="py-2 pr-3">{acc.bank}</td>
                      <td className="py-2 pr-3">{acc.accountType}</td>
                      <td className="py-2 text-slate-300/80">
                        {new Date(acc.openDate).toISOString().slice(0, 10)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="glass-card rounded-2xl p-5">
            <h4 className="text-sm font-semibold text-white mb-3">
              Sample Transactions (Earliest Chronological Edges)
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-slate-300 border-b border-white/10">
                  <tr>
                    <th className="py-2 pr-3">Txn ID</th>
                    <th className="py-2 pr-3">Flow</th>
                    <th className="py-2 pr-3">Amount</th>
                    <th className="py-2">Channel</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {(selectedDataset.sampleTransactions || []).map((txn) => (
                    <tr key={txn.transactionId} className="text-slate-100">
                      <td className="py-2 pr-3 font-mono text-cyan-300">
                        {txn.transactionId}
                      </td>
                      <td className="py-2 pr-3 font-mono">
                        {txn.fromAccount} → {txn.toAccount}
                      </td>
                      <td className="py-2 pr-3 font-medium">
                        ${txn.amount.toLocaleString()}
                      </td>
                      <td className="py-2 text-slate-300/80">{txn.channel}</td>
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
