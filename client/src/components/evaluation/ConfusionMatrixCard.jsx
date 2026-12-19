export default function ConfusionMatrixCard({ title, subtitle, matrix }) {
  if (!matrix) return null;

  return (
    <div className="glass-card rounded-2xl p-5">
      <h4 className="text-sm font-semibold text-white">{title}</h4>
      {subtitle && (
        <p className="text-xs text-slate-300/75 mt-0.5">{subtitle}</p>
      )}

      <div className="mt-4 grid grid-cols-2 gap-3 text-center">
        <div className="p-4 rounded-2xl bg-emerald-400/10 border border-emerald-400/30">
          <p className="text-[11px] uppercase tracking-wider text-emerald-300 font-semibold">
            True Positive (TP)
          </p>
          <p className="text-2xl font-mono font-bold text-white mt-1">
            {matrix.tp}
          </p>
          <p className="text-[11px] text-slate-300/80 mt-0.5">
            Planted suspicious caught
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-red-400/10 border border-red-400/30">
          <p className="text-[11px] uppercase tracking-wider text-red-300 font-semibold">
            False Positive (FP)
          </p>
          <p className="text-2xl font-mono font-bold text-white mt-1">
            {matrix.fp}
          </p>
          <p className="text-[11px] text-slate-300/80 mt-0.5">
            Legitimate flagged
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-amber-400/10 border border-amber-400/30">
          <p className="text-[11px] uppercase tracking-wider text-amber-300 font-semibold">
            False Negative (FN)
          </p>
          <p className="text-2xl font-mono font-bold text-white mt-1">
            {matrix.fn}
          </p>
          <p className="text-[11px] text-slate-300/80 mt-0.5">
            Suspicious missed
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-cyan-400/10 border border-cyan-400/30">
          <p className="text-[11px] uppercase tracking-wider text-cyan-300 font-semibold">
            True Negative (TN)
          </p>
          <p className="text-2xl font-mono font-bold text-white mt-1">
            {matrix.tn}
          </p>
          <p className="text-[11px] text-slate-300/80 mt-0.5">
            Legitimate cleared
          </p>
        </div>
      </div>
    </div>
  );
}
