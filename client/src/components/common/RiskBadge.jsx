export default function RiskBadge({ band, score }) {
  const styles = {
    High: 'bg-red-500/20 text-red-200 border-red-400/40 shadow-[0_0_12px_rgba(239,68,68,0.2)]',
    Medium:
      'bg-amber-500/20 text-amber-200 border-amber-400/40 shadow-[0_0_12px_rgba(245,158,11,0.18)]',
    Low: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40 shadow-[0_0_12px_rgba(16,185,129,0.16)]',
  };

  const cls =
    styles[band] || 'bg-white/10 text-slate-200 border-white/20';

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-semibold backdrop-blur-md border ${cls}`}
    >
      <span>{band || 'Unscored'}</span>
      {score !== undefined && score !== null && (
        <span className="font-mono">({score})</span>
      )}
    </span>
  );
}
