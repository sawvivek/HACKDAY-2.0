import { CheckCircle2, ShieldAlert } from 'lucide-react';

const SIGNAL_LABELS = {
  fastPassThrough: 'Fast Pass-Through',
  fanInFanOut: 'Fan-In / Fan-Out',
  circularFlow: 'Circular Flow',
  layeringChain: 'Layering Chain',
  newAccount: 'New Account Spike',
  crossBankHopping: 'Cross-Bank Hopping',
  structuring: 'Structuring Activity',
};

export default function RiskScoreBreakdown({ prediction }) {
  if (!prediction) return null;

  const barGradient =
    prediction.riskBand === 'High'
      ? 'bg-gradient-to-r from-red-500 to-rose-400 shadow-[0_0_16px_rgba(239,68,68,0.4)]'
      : prediction.riskBand === 'Medium'
        ? 'bg-gradient-to-r from-amber-500 to-yellow-400 shadow-[0_0_16px_rgba(245,158,11,0.35)]'
        : 'bg-gradient-to-r from-emerald-500 to-teal-400 shadow-[0_0_16px_rgba(16,185,129,0.3)]';

  const signals = prediction.scoreBreakdown?.signals || {};

  return (
    <div className="glass-card rounded-2xl p-5 space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h4 className="text-sm font-semibold text-white">
            Risk Score Explanation
          </h4>
          <p className="text-xs text-slate-300/80">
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

      <div className="h-3 rounded-full bg-white/10 overflow-hidden p-0.5">
        <div
          className={`h-full rounded-full ${barGradient} transition-all`}
          style={{ width: `${prediction.riskScore}%` }}
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        {Object.entries(signals)
          .filter(([, pts]) => pts > 0)
          .map(([sig, pts]) => (
            <div
              key={sig}
              className="p-2.5 rounded-xl glass-subcard flex items-center justify-between"
            >
              <span className="text-slate-200 truncate pr-2">
                {SIGNAL_LABELS[sig] || sig}
              </span>
              <span className="font-mono font-semibold text-amber-300">
                +{pts}
              </span>
            </div>
          ))}
      </div>

      {prediction.reasonCodes?.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
            <ShieldAlert className="h-3.5 w-3.5 text-amber-300" />
            Triggered Reason Codes
          </p>
          {prediction.reasonCodes.map((rc, idx) => (
            <div
              key={`${rc.code}-${idx}`}
              className="p-3 rounded-xl glass-subcard text-xs flex items-start justify-between gap-3"
            >
              <div>
                <span className="font-mono font-bold text-amber-300">
                  {rc.code} • {rc.signal}
                </span>
                <p className="text-slate-200 mt-0.5">{rc.description}</p>
              </div>
              <span className="font-mono font-semibold text-amber-300 shrink-0">
                +{rc.points} pts
              </span>
            </div>
          ))}
        </div>
      )}

      {prediction.legitimacyFactors?.length > 0 && (
        <div className="space-y-1.5 p-3.5 rounded-xl bg-emerald-400/10 border border-emerald-400/30">
          <p className="text-xs font-semibold text-emerald-200 flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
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
          <p className="text-xs text-slate-300/80">
            No anomalous pattern or velocity signals triggered for this account.
          </p>
        )}
    </div>
  );
}
