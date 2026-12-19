import { memo } from 'react';

const ACCENT_MAP = {
  cyan: 'text-cyan-300 bg-cyan-400/15 border-cyan-300/30',
  blue: 'text-blue-300 bg-blue-400/15 border-blue-300/30',
  red: 'text-red-300 bg-red-400/15 border-red-400/30',
  amber: 'text-amber-300 bg-amber-400/15 border-amber-400/30',
  green: 'text-emerald-300 bg-emerald-400/15 border-emerald-400/30',
};

function StatCard({ title, value, subtitle, icon: Icon, accent = 'cyan' }) {
  return (
    <div className="glass-card rounded-2xl p-4 hover:border-cyan-300/35 transition-all">
      <div className="flex items-center justify-between text-slate-300/80 text-[11px] font-semibold uppercase tracking-wider">
        <span>{title}</span>
        {Icon && (
          <div
            className={`h-8 w-8 rounded-full border flex items-center justify-center ${
              ACCENT_MAP[accent] || ACCENT_MAP.cyan
            }`}
          >
            <Icon className="h-4 w-4" />
          </div>
        )}
      </div>
      <p className="mt-2.5 text-2xl font-bold text-white tracking-tight">
        {value}
      </p>
      {subtitle && (
        <p className="mt-1 text-xs text-slate-300/75 truncate">{subtitle}</p>
      )}
    </div>
  );
}

export default memo(StatCard);
