export default function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  accent = 'cyan',
}) {
  const accentClasses = {
    cyan: 'text-cyan-400',
    blue: 'text-blue-400',
    red: 'text-red-400',
    amber: 'text-amber-400',
    green: 'text-emerald-400',
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-4 hover:border-slate-700 transition-colors">
      <div className="flex items-center justify-between text-slate-400 text-[11px] font-semibold uppercase tracking-wider">
        <span>{title}</span>
        {Icon && <Icon className={`h-4 w-4 ${accentClasses[accent] || 'text-cyan-400'}`} />}
      </div>
      <p className="mt-2.5 text-2xl font-bold text-white tracking-tight">
        {value}
      </p>
      {subtitle && (
        <p className="mt-1 text-xs text-slate-400 truncate">{subtitle}</p>
      )}
    </div>
  );
}
