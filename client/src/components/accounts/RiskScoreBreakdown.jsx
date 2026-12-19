import { CheckCircle2, ShieldAlert } from 'lucide-react';

export default function RiskScoreBreakdown({ prediction }) {
  if (!prediction) return null;

  const barColor =
    prediction.riskBand === 'High'
      ? 'bg-red-500'
      : prediction.riskBand === 'Medium'
        ? 'bg-amber-500'
        : 'bg-emerald-500';

  const signals = prediction.scoreBreakdown?.signals || {};

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-5 space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h4 className="text-sm font-semibold text-white">
            Risk Score Explanation
          </h4>
          <p className="text-xs text-slate-400">
            Raw signal points ({prediction.scoreBreakdown?.rawSignalPoints || 0}) + legitimacy adjustments ({prediction.scoreBreakdown?.legitimacyAdjustment || 0}) = final score {prediction.riskScore}/100
          </p>
        </div>
        <div className="text-right">
          <span className="text-2xl font-bold font-mono text-white">
            {prediction.riskScore}
          </span>
          <span className="text-xs text-slate-400"> / 100</span>
        </div>
      </div>

      <div className="h-3 rounded-full bg-slate-800 overflow-hidden">
        <div
          className={`h-full ${barColor} transition-all`}
          style={{ width: `${prediction.riskScore}%` }}
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        {Object.entries(signals)
          .filter(([, pts]) => pts > 0)
          .map(([sig, pts]) => (
            <div
              key={sig}
              className="p-2.5 rounded-lg bg-[#070d1a] border border-slate-800 flex items-center justify-between"
            >
              <span className="text-slate-300 truncate pr-2">{sig}</span>
              <span className="font-mono font-semibold text-amber-300">
                +{pts}
              </span>
            </div>
          ))}
      </div>

      {prediction.reasonCodes?.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
            <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
            Triggered Reason Codes
          </p>
          {prediction.reasonCodes.map((rc, idx) => (
            <div
              key={`${rc.code}-${idx}`}
              className="p-3 rounded-lg bg-[#070d1a] border border-slate-800 text-xs flex items-start justify-between gap-3"
            >
              <div>
                <span className="font-mono font-bold text-amber-300">
                  {rc.code} • {rc.signal}
                </span>
                <p className="text-slate-300 mt-0.5">{rc.description}</p>
              </div>
              <span className="font-mono font-semibold text-amber-300 shrink-0">
                +{rc.points} pts
              </span>
            </div>
          ))}
        </div>
      )}

      {prediction.legitimacyFactors?.length > 0 && (
        <div className="space-y-1.5 p-3.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30">
          <p className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            Legitimate Behaviour Adjustments Applied
          </p>
          {prediction.legitimacyFactors.map((lf, idx) => (
            <p key={idx} className="text-xs text-emerald-100/90">
              • {lf}
            </p>
          ))}
        </div>
      )}

      {prediction.reasonCodes?.length === 0 &&
        prediction.legitimacyFactors?.length === 0 && (
          <p className="text-xs text-slate-400">
            No anomalous pattern or velocity signals triggered for this account.
          </p>
        )}
    </div>
  );
}
