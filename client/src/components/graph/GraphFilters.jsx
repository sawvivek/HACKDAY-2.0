import { Download, Play, RotateCcw, Search, Loader2 } from 'lucide-react';
import { getExportCsvUrl } from '../../services/api';

const BANKS = [
  'Bank Alpha',
  'Bank Beta',
  'Bank Gamma',
  'Bank Delta',
  'Bank Epsilon',
];

const ACCOUNT_TYPES = ['Individual', 'Merchant', 'Payroll', 'Utility', 'Gateway'];

export default function GraphFilters({
  datasets,
  filters,
  onChangeFilters,
  onApplySearch,
  onResetFocus,
  onRunFeatures,
  extractingFeatures,
  featuresExtracted,
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="min-w-[200px]">
            <label className="block text-[11px] font-medium text-slate-400 mb-1">
              Dataset Run
            </label>
            <select
              value={filters.datasetId}
              onChange={(e) =>
                onChangeFilters({ ...filters, datasetId: e.target.value, focusAccountId: '' })
              }
              className="w-full rounded-lg bg-[#070d1a] border border-slate-700 px-3 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-400"
            >
              {datasets.map((ds) => (
                <option key={ds._id} value={ds._id}>
                  {ds.name} ({ds.counts.accounts} accts)
                </option>
              ))}
            </select>
          </div>

          <form onSubmit={onApplySearch} className="flex items-end gap-2">
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Search / Focus Account ID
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
                  className="w-44 rounded-lg bg-[#070d1a] border border-slate-700 pl-8 pr-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-cyan-400"
                />
              </div>
            </div>
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/30 text-xs font-medium cursor-pointer"
            >
              Focus
            </button>
            {filters.focusAccountId && (
              <button
                type="button"
                onClick={onResetFocus}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            )}
          </form>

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
              Scope / Max Nodes
            </label>
            <select
              value={filters.limit}
              onChange={(e) =>
                onChangeFilters({ ...filters, limit: Number(e.target.value) })
              }
              className="rounded-lg bg-[#070d1a] border border-slate-700 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-400"
            >
              <option value={60}>Top 60 nodes</option>
              <option value={100}>Top 100 nodes</option>
              <option value={150}>Top 150 nodes</option>
              <option value={220}>Top 220 nodes</option>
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
              <option value="concentric">Concentric Activity</option>
              <option value="breadthfirst">Breadthfirst Flow</option>
              <option value="circle">Circular Ring</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2 pt-4 sm:pt-0">
          <button
            type="button"
            onClick={onRunFeatures}
            disabled={extractingFeatures || !filters.datasetId}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs transition disabled:opacity-50 cursor-pointer"
          >
            {extractingFeatures ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Extracting Features...
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                {featuresExtracted ? 'Re-run Feature Engine' : 'Run Feature Engine'}
              </>
            )}
          </button>

          {featuresExtracted && filters.datasetId && (
            <a
              href={getExportCsvUrl('features', filters.datasetId)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium transition"
            >
              <Download className="h-3.5 w-3.5" />
              Export Features CSV
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
