import { RotateCcw, Search } from 'lucide-react';

const BANKS = [
  'Bank Alpha',
  'Bank Beta',
  'Bank Gamma',
  'Bank Delta',
  'Bank Epsilon',
];

const ACCOUNT_TYPES = ['Individual', 'Merchant', 'Payroll', 'Utility', 'Gateway'];
const RISK_BANDS = ['High', 'Medium', 'Low'];
const PATTERNS = [
  'FAN_IN_FAN_OUT',
  'LAYERING_CHAIN',
  'CIRCULAR_FLOW',
  'STRUCTURING',
  'DORMANT_ACTIVE',
  'CROSS_BANK_HOPPING',
];

export default function GraphFilters({
  clusters = [],
  filters,
  onChangeFilters,
  onApplySearch,
  onResetAll,
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-4 space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <form onSubmit={onApplySearch} className="flex items-end gap-2">
          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1">
              Search Account ID
            </label>
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                placeholder="e.g. ACC00042"
                value={filters.search}
                onChange={(e) =>
                  onChangeFilters({ ...filters, search: e.target.value })
                }
                className="w-40 rounded-lg bg-[#070d1a] border border-slate-700 pl-8 pr-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-cyan-400"
              />
            </div>
          </div>
          <button
            type="submit"
            className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/30 text-xs font-medium cursor-pointer"
          >
            Focus
          </button>
        </form>

        <div>
          <label className="block text-[11px] font-medium text-slate-400 mb-1">
            Focus Cluster
          </label>
          <select
            value={filters.clusterId}
            onChange={(e) =>
              onChangeFilters({
                ...filters,
                clusterId: e.target.value,
                focusAccountId: '',
              })
            }
            className="rounded-lg bg-[#070d1a] border border-slate-700 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-400"
          >
            <option value="">All Clusters / Overview</option>
            {clusters.map((c) => (
              <option key={c.clusterId} value={c.clusterId}>
                {c.clusterId} ({c.accountCount} accts • Max {c.maxRiskScore})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-400 mb-1">
            Risk Band
          </label>
          <select
            value={filters.riskBand}
            onChange={(e) =>
              onChangeFilters({
                ...filters,
                riskBand: e.target.value,
                clusterId: '',
                focusAccountId: '',
              })
            }
            className="rounded-lg bg-[#070d1a] border border-slate-700 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-400"
          >
            <option value="">All Risk Bands</option>
            {RISK_BANDS.map((r) => (
              <option key={r} value={r}>
                {r} Risk
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-400 mb-1">
            Pattern
          </label>
          <select
            value={filters.pattern}
            onChange={(e) =>
              onChangeFilters({
                ...filters,
                pattern: e.target.value,
                clusterId: '',
                focusAccountId: '',
              })
            }
            className="rounded-lg bg-[#070d1a] border border-slate-700 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-400"
          >
            <option value="">All Patterns</option>
            {PATTERNS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-400 mb-1">
            Bank
          </label>
          <select
            value={filters.bank}
            onChange={(e) => onChangeFilters({ ...filters, bank: e.target.value })}
            className="rounded-lg bg-[#070d1a] border border-slate-700 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-400"
          >
            <option value="">All 5 Banks</option>
            {BANKS.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-400 mb-1">
            Account Type
          </label>
          <select
            value={filters.accountType}
            onChange={(e) =>
              onChangeFilters({ ...filters, accountType: e.target.value })
            }
            className="rounded-lg bg-[#070d1a] border border-slate-700 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-400"
          >
            <option value="">All Types</option>
            {ACCOUNT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-400 mb-1">
            Max Nodes
          </label>
          <select
            value={filters.limit}
            onChange={(e) =>
              onChangeFilters({ ...filters, limit: Number(e.target.value) })
            }
            className="rounded-lg bg-[#070d1a] border border-slate-700 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-400"
          >
            <option value={60}>60 nodes</option>
            <option value={100}>100 nodes</option>
            <option value={150}>150 nodes</option>
            <option value={220}>220 nodes</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-400 mb-1">
            Layout
          </label>
          <select
            value={filters.layout}
            onChange={(e) =>
              onChangeFilters({ ...filters, layout: e.target.value })
            }
            className="rounded-lg bg-[#070d1a] border border-slate-700 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-400"
          >
            <option value="cose">Force-Directed (COSE)</option>
            <option value="concentric">Concentric</option>
            <option value="breadthfirst">Breadthfirst</option>
            <option value="circle">Circular</option>
          </select>
        </div>

        <button
          type="button"
          onClick={onResetAll}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs cursor-pointer"
        >
          <RotateCcw className="h-3 w-3" />
          Reset
        </button>
      </div>
    </div>
  );
}
