export default function RiskBadge({ band, score }) {
  const styles = {
    High: 'bg-red-500/15 text-red-300 border-red-500/40',
    Medium: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    Low: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  };

  const cls =
    styles[band] || 'bg-slate-800 text-slate-300 border-slate-700';

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cls}`}
    >
      <span>{band || 'Unscored'}</span>
      {score !== undefined && score !== null && (
        <span className="font-mono">({score})</span>
      )}
    </span>
  );
}
