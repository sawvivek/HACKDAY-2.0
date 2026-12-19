import { Link } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  Crosshair,
  ExternalLink,
  GitFork,
  Loader2,
  Shield,
} from 'lucide-react';
import RiskBadge from '../common/RiskBadge';

function MetricRow({ label, value }) {
  return (
    <div className="flex items-center justify-between py-1.5 text-xs border-b border-white/10 last:border-b-0">
      <span className="text-slate-300/80">{label}</span>
      <span className="font-mono text-white font-medium">{value}</span>
    </div>
  );
}

export default function NodeDetails({
  selectedNode,
  selectedEdge,
  nodeDetail,
  nodeNetwork,
  loadingDetail,
  onFocusAccount,
}) {
  if (selectedEdge && !selectedNode) {
    return (
      <div className="glass-card rounded-2xl p-4 space-y-4">
        <div className="border-b border-white/10 pb-3">
          <p className="text-[11px] uppercase tracking-wider text-cyan-300 font-semibold">
            Aggregated Directed Relationship
          </p>
          <h4 className="mt-1 text-base font-mono font-bold text-white">
            {selectedEdge.source} → {selectedEdge.target}
          </h4>
          <p className="text-xs text-slate-300/80 mt-0.5">
            {selectedEdge.fromBank} → {selectedEdge.toBank}{' '}
            {selectedEdge.isCrossBank ? '(Cross-Bank)' : '(Intra-Bank)'}
          </p>
        </div>

        <div className="space-y-1">
          <MetricRow
            label="Transaction Count"
            value={selectedEdge.transactionCount}
          />
          <MetricRow
            label="Total Volume"
            value={`$${Number(selectedEdge.totalAmount).toLocaleString()}`}
          />
          <MetricRow
            label="Average Amount"
            value={`$${Number(selectedEdge.avgAmount).toLocaleString()}`}
          />
          <MetricRow label="Channels" value={selectedEdge.channels || 'N/A'} />
        </div>

        {selectedEdge.transactionIds?.length > 0 && (
          <div>
            <p className="text-xs font-semibold text-slate-200 mb-2">
              Sample Supporting Transaction IDs
            </p>
            <div className="flex flex-wrap gap-1.5">
              {selectedEdge.transactionIds.slice(0, 14).map((tid) => (
                <span
                  key={tid}
                  className="text-[11px] font-mono px-2.5 py-0.5 rounded-full glass-subcard text-cyan-300"
                >
                  {tid}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="flex gap-2 pt-2">
          <button
            type="button"
            onClick={() => onFocusAccount(selectedEdge.source)}
            className="btn-glass flex-1 px-3 py-1.5 rounded-full text-xs cursor-pointer"
          >
            Focus {selectedEdge.source}
          </button>
          <button
            type="button"
            onClick={() => onFocusAccount(selectedEdge.target)}
            className="btn-glass flex-1 px-3 py-1.5 rounded-full text-xs cursor-pointer"
          >
            Focus {selectedEdge.target}
          </button>
        </div>
      </div>
    );
  }

  if (!selectedNode) {
    return (
      <div className="glass-card rounded-2xl p-6 text-center space-y-3 h-[580px] flex flex-col justify-center">
        <div className="h-12 w-12 rounded-full bg-cyan-400/15 border border-cyan-300/30 flex items-center justify-center mx-auto text-cyan-300">
          <GitFork className="h-6 w-6" />
        </div>
        <h4 className="text-sm font-semibold text-white">
          Select a Node or Edge
        </h4>
        <p className="text-xs text-slate-300/80 leading-relaxed">
          Click any account node to inspect its risk score, reason codes, pattern signals, FIFO dwell estimate, and counterparties—or use Focus Cluster above to isolate a suspicious network.
        </p>
      </div>
    );
  }

  if (loadingDetail) {
    return (
      <div className="glass-card rounded-2xl p-6 flex items-center justify-center gap-2 text-sm text-slate-200 h-[580px]">
        <Loader2 className="h-4 w-4 animate-spin text-cyan-300" />
        Loading account intelligence...
      </div>
    );
  }

  const acc = nodeDetail?.account;
  const f = nodeDetail?.features;
  const pred = nodeDetail?.prediction;

  return (
    <div className="glass-card rounded-2xl p-4 space-y-4 max-h-[580px] overflow-y-auto">
      <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="text-lg font-mono font-bold text-white">
              {acc?.accountId || selectedNode}
            </h4>
            {pred && <RiskBadge band={pred.riskBand} score={pred.riskScore} />}
          </div>
          <p className="text-xs text-slate-300/80 mt-1">
            {acc?.bank} • {acc?.accountType}
            {pred?.clusterId ? ` • Cluster ${pred.clusterId}` : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onFocusAccount(selectedNode)}
          className="btn-glass inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-cyan-200 text-xs font-medium cursor-pointer shrink-0"
        >
          <Crosshair className="h-3.5 w-3.5" />
          Ego Graph
        </button>
      </div>

      <Link
        to={`/accounts/${acc?.accountId || selectedNode}`}
        className="w-full btn-glow inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full font-semibold text-xs"
      >
        Open Full Account Investigation
        <ExternalLink className="h-3.5 w-3.5" />
      </Link>

      {pred && (
        <div className="space-y-2">
          {pred.detectedPatterns?.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {pred.detectedPatterns.map((pat) => (
                <span
                  key={pat}
                  className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-red-400/15 text-red-200 border border-red-400/30"
                >
                  {pat}
                </span>
              ))}
            </div>
          )}

          {pred.reasonCodes?.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-slate-100">
                Reason Codes
              </p>
              {pred.reasonCodes.map((rc, idx) => (
                <div
                  key={`${rc.code}-${idx}`}
                  className="p-2.5 rounded-xl glass-subcard text-[11px]"
                >
                  <span className="font-mono font-bold text-amber-300">
                    {rc.code} (+{rc.points})
                  </span>
                  <p className="text-slate-200 mt-0.5">{rc.description}</p>
                </div>
              ))}
            </div>
          )}

          {pred.legitimacyFactors?.length > 0 && (
            <div className="p-2.5 rounded-xl bg-emerald-400/10 border border-emerald-400/30 text-[11px] text-emerald-100 space-y-1">
              <p className="font-semibold">Legitimacy Adjustments Applied:</p>
              {pred.legitimacyFactors.map((lf, i) => (
                <p key={i}>• {lf}</p>
              ))}
            </div>
          )}
        </div>
      )}

      {f && (
        <div className="space-y-3">
          <div>
            <p className="text-xs font-semibold text-cyan-300 mb-1 flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              Key Behavioral Features
            </p>
            <MetricRow
              label="In / Out Degree"
              value={`${f.graphFeatures.inDegree} / ${f.graphFeatures.outDegree}`}
            />
            <MetricRow
              label="Incoming / Outgoing"
              value={`$${f.financialFeatures.totalIncomingAmount.toLocaleString()} / $${f.financialFeatures.totalOutgoingAmount.toLocaleString()}`}
            />
            <MetricRow
              label="Pass-Through Ratio"
              value={f.financialFeatures.passThroughRatio}
            />
            <MetricRow
              label="Median Dwell (FIFO Est.)"
              value={
                f.timingFeatures.estimatedMedianDwellHours !== null
                  ? `${f.timingFeatures.estimatedMedianDwellHours} hrs`
                  : 'N/A'
              }
            />
            <MetricRow
              label="Cross-Bank Ratio"
              value={`${Math.round(f.networkFeatures.crossBankTransactionRatio * 100)}%`}
            />
          </div>

          <div>
            <p className="text-xs font-semibold text-cyan-300 mb-1 flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5" />
              Account Tenure
            </p>
            <MetricRow
              label="Account Age / Active Days"
              value={`${f.accountHistoryFeatures.accountAgeDays}d / ${f.accountHistoryFeatures.daysActive}d`}
            />
          </div>
        </div>
      )}

      {nodeNetwork && (
        <div className="space-y-2.5 pt-2 border-t border-white/10">
          <div>
            <p className="text-xs font-semibold text-slate-100 mb-1 flex items-center gap-1">
              <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-300" />
              Incoming ({nodeNetwork.incomingNeighbours.length})
            </p>
            <div className="space-y-1 max-h-24 overflow-y-auto">
              {nodeNetwork.incomingNeighbours.slice(0, 5).map((n) => (
                <button
                  key={`in-${n.accountId}`}
                  type="button"
                  onClick={() => onFocusAccount(n.accountId)}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl glass-subcard hover:bg-white/10 text-[11px] cursor-pointer"
                >
                  <span className="font-mono text-cyan-300">{n.accountId}</span>
                  <span className="text-slate-200">
                    {n.transactionCount}x • ${n.totalAmount.toLocaleString()}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-100 mb-1 flex items-center gap-1">
              <ArrowUpRight className="h-3.5 w-3.5 text-amber-300" />
              Outgoing ({nodeNetwork.outgoingNeighbours.length})
            </p>
            <div className="space-y-1 max-h-24 overflow-y-auto">
              {nodeNetwork.outgoingNeighbours.slice(0, 5).map((n) => (
                <button
                  key={`out-${n.accountId}`}
                  type="button"
                  onClick={() => onFocusAccount(n.accountId)}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl glass-subcard hover:bg-white/10 text-[11px] cursor-pointer"
                >
                  <span className="font-mono text-cyan-300">{n.accountId}</span>
                  <span className="text-slate-200">
                    {n.transactionCount}x • ${n.totalAmount.toLocaleString()}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
