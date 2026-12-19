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
    <div className="glass-card rounded-2xl p-4 space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <form onSubmit={onApplySearch} className="flex items-end gap-2">
          <div>
            <label className="block text-[11px] font-medium text-slate-300 mb-1">
              Search Account ID
            </label>
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="e.g. ACC00042"
                value={filters.search}
                onChange={(e) =>
                  onChangeFilters({ ...filters, search: e.target.value })
                }
                className="w-40 glass-input rounded-full pl-8 pr-3 py-1.5 text-xs font-mono"
              />
            </div>
          </div>
          <button
            type="submit"
            className="btn-glow px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer"
          >
            Focus
          </button>
        </form>

        <div>
          <label className="block text-[11px] font-medium text-slate-300 mb-1">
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
            className="glass-input rounded-full px-3 py-1.5 text-xs"
          >
            <option value="" className="bg-[#09122e]">
              All Clusters / Overview
            </option>
            {clusters.map((c) => (
              <option key={c.clusterId} value={c.clusterId} className="bg-[#09122e]">
                {c.clusterId} ({c.accountCount} accts • Max {c.maxRiskScore})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-300 mb-1">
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
            className="glass-input rounded-full px-3 py-1.5 text-xs"
          >
            <option value="" className="bg-[#09122e]">
              All Risk Bands
            </option>
            {RISK_BANDS.map((r) => (
              <option key={r} value={r} className="bg-[#09122e]">
                {r} Risk
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-300 mb-1">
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
            className="glass-input rounded-full px-3 py-1.5 text-xs"
          >
            <option value="" className="bg-[#09122e]">
              All Patterns
            </option>
            {PATTERNS.map((p) => (
              <option key={p} value={p} className="bg-[#09122e]">
                {p}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-300 mb-1">
            Bank
          </label>
          <select
            value={filters.bank}
            onChange={(e) => onChangeFilters({ ...filters, bank: e.target.value })}
            className="glass-input rounded-full px-3 py-1.5 text-xs"
          >
            <option value="" className="bg-[#09122e]">
              All 5 Banks
            </option>
            {BANKS.map((b) => (
              <option key={b} value={b} className="bg-[#09122e]">
                {b}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-300 mb-1">
            Account Type
          </label>
          <select
            value={filters.accountType}
            onChange={(e) =>
              onChangeFilters({ ...filters, accountType: e.target.value })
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
          <label className="block text-[11px] font-medium text-slate-300 mb-1">
            Max Nodes
          </label>
          <select
            value={filters.limit}
            onChange={(e) =>
              onChangeFilters({ ...filters, limit: Number(e.target.value) })
            }
            className="glass-input rounded-full px-3 py-1.5 text-xs"
          >
            <option value={60} className="bg-[#09122e]">
              60 nodes
            </option>
            <option value={100} className="bg-[#09122e]">
              100 nodes
            </option>
            <option value={150} className="bg-[#09122e]">
              150 nodes
            </option>
            <option value={220} className="bg-[#09122e]">
              220 nodes
            </option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-300 mb-1">
            Layout
          </label>
          <select
            value={filters.layout}
            onChange={(e) =>
              onChangeFilters({ ...filters, layout: e.target.value })
            }
            className="glass-input rounded-full px-3 py-1.5 text-xs"
          >
            <option value="cose" className="bg-[#09122e]">
              Force-Directed (COSE)
            </option>
            <option value="concentric" className="bg-[#09122e]">
              Concentric
            </option>
            <option value="breadthfirst" className="bg-[#09122e]">
              Breadthfirst
            </option>
            <option value="circle" className="bg-[#09122e]">
              Circular
            </option>
          </select>
        </div>

        <button
          type="button"
          onClick={onResetAll}
          className="btn-glass inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs cursor-pointer"
        >
          <RotateCcw className="h-3 w-3" />
          Reset
        </button>
      </div>
    </div>
  );
}
