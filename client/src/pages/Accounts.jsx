import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  Search,
  ShieldAlert,
  Users,
} from 'lucide-react';
import RiskBadge from '../components/common/RiskBadge';
import useDebounce from '../hooks/useDebounce';
import { extractApiError, getPredictions } from '../services/api';

const BANKS = [
  'Bank Alpha',
  'Bank Beta',
  'Bank Gamma',
  'Bank Delta',
  'Bank Epsilon',
];
const ACCOUNT_TYPES = ['Individual', 'Merchant', 'Payroll', 'Utility', 'Gateway'];

export default function Accounts({ selectedDatasetId, analysisVersion }) {
  const navigate = useNavigate();
  const [quickId, setQuickId] = useState('');
  const [filters, setFilters] = useState({
    search: '',
    bank: '',
    accountType: '',
    riskBand: '',
    page: 1,
    limit: 20,
  });
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const debouncedSearch = useDebounce(filters.search, 250);
  const [demoExamples, setDemoExamples] = useState({
    highRiskAccount: null,
    lowRiskMerchant: null,
  });

  useEffect(() => {
    if (!selectedDatasetId) return;
    Promise.all([
      getPredictions({
        datasetId: selectedDatasetId,
        riskBand: 'High',
        sortBy: 'riskScore',
        sortDir: 'desc',
        limit: 1,
      }),
      getPredictions({
        datasetId: selectedDatasetId,
        accountType: 'Merchant',
        riskBand: 'Low',
        sortBy: 'totalIncomingAmount',
        sortDir: 'desc',
        limit: 1,
      }),
    ])
      .then(([highRes, merchRes]) => {
        setDemoExamples({
          highRiskAccount: highRes.data?.[0] || null,
          lowRiskMerchant: merchRes.data?.[0] || null,
        });
      })
      .catch(() => {
        setDemoExamples({ highRiskAccount: null, lowRiskMerchant: null });
      });
  }, [selectedDatasetId, analysisVersion]);

  const loadAccounts = useCallback(async () => {
    if (!selectedDatasetId) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await getPredictions({
        datasetId: selectedDatasetId,
        search: debouncedSearch || undefined,
        bank: filters.bank || undefined,
        accountType: filters.accountType || undefined,
        riskBand: filters.riskBand || undefined,
        page: filters.page,
        limit: filters.limit,
      });
      setItems(res.data || []);
      setTotal(res.total || 0);
      setTotalPages(res.totalPages || 1);
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [
    selectedDatasetId,
    analysisVersion,
    debouncedSearch,
    filters.bank,
    filters.accountType,
    filters.riskBand,
    filters.page,
    filters.limit,
  ]);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  function handleQuickOpen(e) {
    e.preventDefault();
    const id = quickId.trim().toUpperCase();
    if (id) navigate(`/accounts/${id}`);
  }

  return (
    <div className="space-y-5">
      <div className="glass-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-white flex items-center gap-2">
            <Users className="h-5 w-5 text-cyan-300" />
            Account Investigation Directory
          </h3>
          <p className="text-xs text-slate-300/80 mt-0.5">
            Inspect any suspicious or legitimate hub account (e.g., compare a High-Risk Mule vs a Low-Risk Merchant)
          </p>
        </div>

        <form onSubmit={handleQuickOpen} className="flex items-center gap-2">
          <input
            type="text"
            placeholder="Jump to Account ID (e.g. ACC00001)"
            value={quickId}
            onChange={(e) => setQuickId(e.target.value)}
            className="w-60 glass-input rounded-full px-4 py-2 text-xs font-mono"
          />
          <button
            type="submit"
            className="btn-glow px-4 py-2 rounded-full font-semibold text-xs cursor-pointer"
          >
            Investigate
          </button>
        </form>
      </div>

      {(demoExamples.highRiskAccount || demoExamples.lowRiskMerchant) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {demoExamples.highRiskAccount && (
            <Link
              to={`/accounts/${demoExamples.highRiskAccount.accountId}`}
              className="glass-card rounded-2xl p-4 border-red-400/30 hover:border-red-400/50 bg-red-500/5 flex items-center justify-between gap-3 transition"
            >
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-red-400/15 border border-red-400/30 flex items-center justify-center text-red-300 shrink-0">
                  <ShieldAlert className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-red-200">
                    Top Flagged High-Risk Account
                  </p>
                  <p className="text-[11px] text-slate-200 mt-0.5 font-mono">
                    {demoExamples.highRiskAccount.accountId} •{' '}
                    {demoExamples.highRiskAccount.bank} • Score{' '}
                    {demoExamples.highRiskAccount.riskScore}
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-red-200 inline-flex items-center gap-1 shrink-0">
                Compare <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          )}

          {demoExamples.lowRiskMerchant && (
            <Link
              to={`/accounts/${demoExamples.lowRiskMerchant.accountId}`}
              className="glass-card rounded-2xl p-4 border-emerald-400/30 hover:border-emerald-400/50 bg-emerald-500/5 flex items-center justify-between gap-3 transition"
            >
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-emerald-400/15 border border-emerald-400/30 flex items-center justify-center text-emerald-300 shrink-0">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-emerald-200">
                    High-Volume Legitimate Merchant (False-Positive Test)
                  </p>
                  <p className="text-[11px] text-slate-200 mt-0.5 font-mono">
                    {demoExamples.lowRiskMerchant.accountId} •{' '}
                    {demoExamples.lowRiskMerchant.bank} • Score{' '}
                    {demoExamples.lowRiskMerchant.riskScore}
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-emerald-200 inline-flex items-center gap-1 shrink-0">
                Compare <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          )}
        </div>
      )}

      <div className="glass-card rounded-2xl p-4 flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-[11px] text-slate-300 mb-1">
            Filter Account ID
          </label>
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="ACC..."
              value={filters.search}
              onChange={(e) =>
                setFilters({ ...filters, search: e.target.value, page: 1 })
              }
              className="w-40 glass-input rounded-full pl-8 pr-3 py-1.5 text-xs font-mono"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] text-slate-300 mb-1">Bank</label>
          <select
            value={filters.bank}
            onChange={(e) =>
              setFilters({ ...filters, bank: e.target.value, page: 1 })
            }
            className="glass-input rounded-full px-3 py-1.5 text-xs"
          >
            <option value="" className="bg-[#09122e]">
              All Banks
            </option>
            {BANKS.map((b) => (
              <option key={b} value={b} className="bg-[#09122e]">
                {b}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] text-slate-300 mb-1">
            Account Type
          </label>
          <select
            value={filters.accountType}
            onChange={(e) =>
              setFilters({ ...filters, accountType: e.target.value, page: 1 })
            }
            className="glass-input rounded-full px-3 py-1.5 text-xs"
          >
            <option value="" className="bg-[#09122e]">
              All Types
            </option>
            {ACCOUNT_TYPES.map((t) => (
              <option key={t} value={t} className="bg-[#09122e]">
                {t}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] text-slate-300 mb-1">
            Risk Band
          </label>
          <select
            value={filters.riskBand}
            onChange={(e) =>
              setFilters({ ...filters, riskBand: e.target.value, page: 1 })
            }
            className="glass-input rounded-full px-3 py-1.5 text-xs"
          >
            <option value="" className="bg-[#09122e]">
              All Bands
            </option>
            <option value="High" className="bg-[#09122e]">
              High
            </option>
            <option value="Medium" className="bg-[#09122e]">
              Medium
            </option>
            <option value="Low" className="bg-[#09122e]">
              Low
            </option>
          </select>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl glass-card border-red-400/40 bg-red-500/10 text-red-200 text-xs">
          {errorMsg}
        </div>
      )}

      <div className="glass-card rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-200 flex items-center justify-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin text-cyan-300" />
            Loading accounts...
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-300/80">
            No scored accounts match the current filter. Run Full Analysis if not yet completed.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/[0.04] text-slate-300 border-b border-white/10">
                <tr>
                  <th className="px-4 py-3">Account ID</th>
                  <th className="px-4 py-3">Bank</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Risk</th>
                  <th className="px-4 py-3">In / Out Volume</th>
                  <th className="px-4 py-3">Median Dwell</th>
                  <th className="px-4 py-3">Patterns</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {items.map((row) => (
                  <tr key={row.accountId} className="hover:bg-white/[0.04]">
                    <td className="px-4 py-3 font-mono text-cyan-300 font-semibold">
                      {row.accountId}
                    </td>
                    <td className="px-4 py-3 text-slate-100">{row.bank}</td>
                    <td className="px-4 py-3 text-slate-200">{row.accountType}</td>
                    <td className="px-4 py-3">
                      <RiskBadge band={row.riskBand} score={row.riskScore} />
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-200">
                      ${row.featureSummary?.totalIncomingAmount?.toLocaleString() || 0} / $
                      {row.featureSummary?.totalOutgoingAmount?.toLocaleString() || 0}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-200">
                      {row.featureSummary?.estimatedMedianDwellHours !== null &&
                      row.featureSummary?.estimatedMedianDwellHours !== undefined
                        ? `${row.featureSummary.estimatedMedianDwellHours}h`
                        : 'N/A'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {(row.detectedPatterns || []).slice(0, 2).map((p) => (
                          <span
                            key={p}
                            className="text-[10px] font-mono px-2 py-0.5 rounded-full glass-subcard text-slate-200"
                          >
                            {p}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        to={`/accounts/${row.accountId}`}
                        className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 font-medium"
                      >
                        Investigate
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="px-4 py-3 border-t border-white/10 flex items-center justify-between text-xs text-slate-300/80">
          <span>
            Showing page {filters.page} of {totalPages} ({total} accounts)
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={filters.page <= 1}
              onClick={() => setFilters({ ...filters, page: filters.page - 1 })}
              className="btn-glass px-3.5 py-1 rounded-full disabled:opacity-40 cursor-pointer"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={filters.page >= totalPages}
              onClick={() => setFilters({ ...filters, page: filters.page + 1 })}
              className="btn-glass px-3.5 py-1 rounded-full disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
