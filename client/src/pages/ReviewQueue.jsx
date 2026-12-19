import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpDown,
  Download,
  ExternalLink,
  ListChecks,
  Loader2,
  Search,
} from 'lucide-react';
import RiskBadge from '../components/common/RiskBadge';
import {
  extractApiError,
  getExportCsvUrl,
  getPredictions,
} from '../services/api';

const BANKS = [
  'Bank Alpha',
  'Bank Beta',
  'Bank Gamma',
  'Bank Delta',
  'Bank Epsilon',
];
const PATTERNS = [
  'FAN_IN_FAN_OUT',
  'LAYERING_CHAIN',
  'CIRCULAR_FLOW',
  'STRUCTURING',
  'DORMANT_ACTIVE',
  'CROSS_BANK_HOPPING',
];

export default function ReviewQueue({ selectedDatasetId, analysisVersion }) {
  const [filters, setFilters] = useState({
    search: '',
    riskBand: '',
    bank: '',
    pattern: '',
    flaggedOnly: true,
    sortBy: 'riskScore',
    sortDir: 'desc',
    page: 1,
    limit: 25,
  });

  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  const loadQueue = useCallback(async () => {
    if (!selectedDatasetId) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await getPredictions({
        datasetId: selectedDatasetId,
        search: filters.search || undefined,
        riskBand: filters.riskBand || undefined,
        bank: filters.bank || undefined,
        pattern: filters.pattern || undefined,
        flaggedOnly: filters.flaggedOnly ? 'true' : undefined,
        sortBy: filters.sortBy,
        sortDir: filters.sortDir,
        page: filters.page,
        limit: filters.limit,
      });
      setRows(res.data || []);
      setTotal(res.total || 0);
      setTotalPages(res.totalPages || 1);
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [selectedDatasetId, analysisVersion, filters]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  function toggleSort(column) {
    setFilters((prev) => ({
      ...prev,
      sortBy: column,
      sortDir:
        prev.sortBy === column && prev.sortDir === 'desc' ? 'asc' : 'desc',
      page: 1,
    }));
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-white flex items-center gap-2">
            <ListChecks className="h-5 w-5 text-cyan-400" />
            Analyst Review Queue
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Accounts prioritized for human review based on graph pattern evidence and explainable risk scores (a flag is not proof of wrongdoing).
          </p>
        </div>
        {selectedDatasetId && (
          <a
            href={getExportCsvUrl('predictions', selectedDatasetId)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 text-xs font-semibold transition"
          >
            <Download className="h-3.5 w-3.5" />
            Export Predictions CSV
          </a>
        )}
      </div>

      <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-4 flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-[11px] text-slate-400 mb-1">
            Search Account
          </label>
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="ACC..."
              value={filters.search}
              onChange={(e) =>
                setFilters({ ...filters, search: e.target.value, page: 1 })
              }
              className="w-40 rounded-lg bg-[#070d1a] border border-slate-700 pl-8 pr-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-cyan-400"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] text-slate-400 mb-1">
            Risk Band
          </label>
          <select
            value={filters.riskBand}
            onChange={(e) =>
              setFilters({ ...filters, riskBand: e.target.value, page: 1 })
            }
            className="rounded-lg bg-[#070d1a] border border-slate-700 px-2.5 py-1.5 text-xs text-white"
          >
            <option value="">All Bands</option>
            <option value="High">High (70–100)</option>
            <option value="Medium">Medium (40–69)</option>
            <option value="Low">Low (0–39)</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] text-slate-400 mb-1">Bank</label>
          <select
            value={filters.bank}
            onChange={(e) =>
              setFilters({ ...filters, bank: e.target.value, page: 1 })
            }
            className="rounded-lg bg-[#070d1a] border border-slate-700 px-2.5 py-1.5 text-xs text-white"
          >
            <option value="">All Banks</option>
            {BANKS.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] text-slate-400 mb-1">
            Detected Pattern
          </label>
          <select
            value={filters.pattern}
            onChange={(e) =>
              setFilters({ ...filters, pattern: e.target.value, page: 1 })
            }
            className="rounded-lg bg-[#070d1a] border border-slate-700 px-2.5 py-1.5 text-xs text-white"
          >
            <option value="">All Patterns</option>
            {PATTERNS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#070d1a] border border-slate-700 text-xs text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={filters.flaggedOnly}
            onChange={(e) =>
              setFilters({
                ...filters,
                flaggedOnly: e.target.checked,
                page: 1,
              })
            }
            className="accent-cyan-400"
          />
          Flagged for review only (Score &ge; 40)
        </label>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl border border-red-500/40 bg-red-500/10 text-red-200 text-xs">
          {errorMsg}
        </div>
      )}

      <div className="rounded-xl border border-slate-800 bg-[#0b1324] overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-300 flex items-center justify-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
            Loading review queue...
          </div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            No accounts match these filters. Run Full Analysis if predictions have not been generated yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#070d1a] text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('accountId')}
                      className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                    >
                      Account ID <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('bank')}
                      className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                    >
                      Bank <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('riskScore')}
                      className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                    >
                      Risk Score &amp; Band <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3">Detected Patterns</th>
                  <th className="px-4 py-3">Reason Codes</th>
                  <th className="px-4 py-3">Supporting Txns</th>
                  <th className="px-4 py-3">Review Status</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {rows.map((r) => (
                  <tr key={r.accountId} className="hover:bg-slate-900/40">
                    <td className="px-4 py-3 font-mono font-semibold text-cyan-300">
                      {r.accountId}
                    </td>
                    <td className="px-4 py-3 text-slate-200">{r.bank}</td>
                    <td className="px-4 py-3 text-slate-300">{r.accountType}</td>
                    <td className="px-4 py-3">
                      <RiskBadge band={r.riskBand} score={r.riskScore} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {(r.detectedPatterns || []).map((p) => (
                          <span
                            key={p}
                            className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-200"
                          >
                            {p}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-amber-300">
                      {(r.reasonCodes || []).map((c) => c.code).join(', ') || '—'}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-200">
                      {(r.supportingTransactionIds || []).length}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-[11px] font-medium px-2 py-0.5 rounded ${
                          r.flaggedForReview
                            ? 'bg-amber-500/15 text-amber-300'
                            : 'bg-emerald-500/10 text-emerald-300'
                        }`}
                      >
                        {r.flaggedForReview ? 'Flagged for review' : 'Cleared'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        to={`/accounts/${r.accountId}`}
                        className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 font-medium"
                      >
                        Inspect
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="px-4 py-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <span>
            Page {filters.page} of {totalPages} ({total} matching accounts)
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={filters.page <= 1}
              onClick={() => setFilters({ ...filters, page: filters.page - 1 })}
              className="px-3 py-1 rounded bg-slate-800 text-slate-200 disabled:opacity-40 cursor-pointer"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={filters.page >= totalPages}
              onClick={() => setFilters({ ...filters, page: filters.page + 1 })}
              className="px-3 py-1 rounded bg-slate-800 text-slate-200 disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
