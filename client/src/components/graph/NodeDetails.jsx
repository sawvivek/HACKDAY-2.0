import {
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  Crosshair,
  GitFork,
  Loader2,
  Play,
  Shield,
} from 'lucide-react';

function MetricRow({ label, value }) {
  return (
    <div className="flex items-center justify-between py-1 text-xs border-b border-slate-800/60 last:border-b-0">
      <span className="text-slate-400">{label}</span>
      <span className="font-mono text-slate-100 font-medium">{value}</span>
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
  onRunFeatures,
  extractingFeatures,
}) {
  if (selectedEdge && !selectedNode) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-4 space-y-4">
        <div className="border-b border-slate-800 pb-3">
          <p className="text-[11px] uppercase tracking-wider text-cyan-400 font-semibold">
            Aggregated Directed Relationship
          </p>
          <h4 className="mt-1 text-base font-mono font-bold text-white">
            {selectedEdge.source} → {selectedEdge.target}
          </h4>
          <p className="text-xs text-slate-400 mt-0.5">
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
            <p className="text-xs font-semibold text-slate-300 mb-2">
              Sample Supporting Transaction IDs
            </p>
            <div className="flex flex-wrap gap-1.5">
              {selectedEdge.transactionIds.slice(0, 16).map((tid) => (
                <span
                  key={tid}
                  className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-cyan-300"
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
            className="flex-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
          >
            Focus {selectedEdge.source}
          </button>
          <button
            type="button"
            onClick={() => onFocusAccount(selectedEdge.target)}
            className="flex-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
          >
            Focus {selectedEdge.target}
          </button>
        </div>
      </div>
    );
  }

  if (!selectedNode) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-6 text-center space-y-3 h-full flex flex-col justify-center">
        <GitFork className="h-8 w-8 text-cyan-400 mx-auto" />
        <h4 className="text-sm font-semibold text-white">
          Select a Node or Edge
        </h4>
        <p className="text-xs text-slate-400 leading-relaxed">
          Click any account node in the Cytoscape graph to inspect its extracted graph, financial, timing (FIFO dwell estimate), network, and history features. Click any directed edge to view aggregated transfer evidence.
        </p>
      </div>
    );
  }

  if (loadingDetail) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-6 flex items-center justify-center gap-2 text-sm text-slate-300 h-[580px]">
        <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
        Loading account analytics...
      </div>
    );
  }

  const acc = nodeDetail?.account;
  const f = nodeDetail?.features;

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-4 space-y-4 max-h-[580px] overflow-y-auto">
      <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-3">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-cyan-400 font-semibold">
            Account Feature Inspector
          </p>
          <h4 className="text-lg font-mono font-bold text-white">
            {acc?.accountId || selectedNode}
          </h4>
          <p className="text-xs text-slate-400">
            {acc?.bank} • {acc?.accountType} • Opened{' '}
            {acc?.openDate ? new Date(acc.openDate).toISOString().slice(0, 10) : 'N/A'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onFocusAccount(selectedNode)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30 text-xs font-medium cursor-pointer shrink-0"
        >
          <Crosshair className="h-3.5 w-3.5" />
          Ego Graph
        </button>
      </div>

      {!f ? (
        <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-500/10 text-xs text-amber-200 space-y-2">
          <p>
            Features have not been extracted for this dataset yet. Run the Feature Engine to populate behavioral metrics.
          </p>
          <button
            type="button"
            onClick={onRunFeatures}
            disabled={extractingFeatures}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 font-semibold cursor-pointer"
          >
            <Play className="h-3 w-3" />
            Extract Features Now
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div>
            <p className="text-xs font-semibold text-cyan-300 mb-1.5">
              Graph Topology Features
            </p>
            <MetricRow
              label="In / Out / Total Degree"
              value={`${f.graphFeatures.inDegree} / ${f.graphFeatures.outDegree} / ${f.graphFeatures.totalDegree}`}
            />
            <MetricRow
              label="Unique In / Out Counterparties"
              value={`${f.graphFeatures.uniqueIncomingCounterparties} / ${f.graphFeatures.uniqueOutgoingCounterparties}`}
            />
            <MetricRow
              label="PageRank / Betweenness"
              value={`${f.graphFeatures.pageRank} / ${f.graphFeatures.betweennessCentrality}`}
            />
            <MetricRow
              label="Connected Component"
              value={`${f.graphFeatures.connectedComponentId} (${f.graphFeatures.componentSize})`}
            />
          </div>

          <div>
            <p className="text-xs font-semibold text-cyan-300 mb-1.5">
              Financial Behavior
            </p>
            <MetricRow
              label="Total Incoming"
              value={`$${f.financialFeatures.totalIncomingAmount.toLocaleString()}`}
            />
            <MetricRow
              label="Total Outgoing"
              value={`$${f.financialFeatures.totalOutgoingAmount.toLocaleString()}`}
            />
            <MetricRow
              label="Pass-Through Ratio"
              value={f.financialFeatures.passThroughRatio}
            />
            <MetricRow
              label="Amount Regularity"
              value={f.financialFeatures.amountRegularity}
            />
            <MetricRow
              label="Near-Threshold Txns"
              value={f.financialFeatures.structuringNearThresholdCount}
            />
          </div>

          <div>
            <p className="text-xs font-semibold text-cyan-300 mb-1.5 flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              Timing &amp; Dwell Approximation
            </p>
            <MetricRow
              label="Median Dwell (FIFO Est.)"
              value={
                f.timingFeatures.estimatedMedianDwellHours !== null
                  ? `${f.timingFeatures.estimatedMedianDwellHours} hrs`
                  : 'N/A'
              }
            />
            <MetricRow
              label="Fast Forwarding Ratio (<=4h)"
              value={`${Math.round(f.timingFeatures.fastForwardingRatio * 100)}%`}
            />
            <MetricRow
              label="Max Txns in 6h Window"
              value={f.timingFeatures.shortWindowTxnsCount}
            />
            <MetricRow
              label="Burstiness / Active Days"
              value={`${f.timingFeatures.burstiness} / ${f.timingFeatures.activeDays}d`}
            />
          </div>

          <div>
            <p className="text-xs font-semibold text-cyan-300 mb-1.5 flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5" />
              Network &amp; Account History
            </p>
            <MetricRow
              label="Cross-Bank Ratio"
              value={`${Math.round(f.networkFeatures.crossBankTransactionRatio * 100)}%`}
            />
            <MetricRow
              label="Distinct Banks Involved"
              value={f.networkFeatures.distinctBanksInvolved}
            />
            <MetricRow
              label="Repeat Counterparty Ratio"
              value={`${Math.round(f.networkFeatures.repeatCounterpartyRatio * 100)}%`}
            />
            <MetricRow
              label="Cycle / Relay Signals"
              value={`${f.networkFeatures.cycleMembershipCount} cycles / ${f.networkFeatures.timeRespectingPathParticipation} relays`}
            />
            <MetricRow
              label="Account Age / Sudden Burst"
              value={`${f.accountHistoryFeatures.accountAgeDays}d / ${
                f.accountHistoryFeatures.suddenActivityAfterInactivity ? 'YES' : 'No'
              }`}
            />
          </div>
        </div>
      )}

      {nodeNetwork && (
        <div className="space-y-3 pt-2 border-t border-slate-800">
          <div>
            <p className="text-xs font-semibold text-slate-200 mb-1.5 flex items-center gap-1">
              <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-400" />
              Top Incoming Counterparties ({nodeNetwork.incomingNeighbours.length})
            </p>
            <div className="space-y-1 max-h-28 overflow-y-auto">
              {nodeNetwork.incomingNeighbours.slice(0, 6).map((n) => (
                <button
                  key={`in-${n.accountId}`}
                  type="button"
                  onClick={() => onFocusAccount(n.accountId)}
                  className="w-full flex items-center justify-between px-2 py-1 rounded bg-[#070d1a] hover:bg-slate-800 text-[11px] cursor-pointer"
                >
                  <span className="font-mono text-cyan-300">
                    {n.accountId} ({n.bank.replace('Bank ', '')})
                  </span>
                  <span className="text-slate-300">
                    {n.transactionCount}x • ${n.totalAmount.toLocaleString()}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-200 mb-1.5 flex items-center gap-1">
              <ArrowUpRight className="h-3.5 w-3.5 text-amber-400" />
              Top Outgoing Counterparties ({nodeNetwork.outgoingNeighbours.length})
            </p>
            <div className="space-y-1 max-h-28 overflow-y-auto">
              {nodeNetwork.outgoingNeighbours.slice(0, 6).map((n) => (
                <button
                  key={`out-${n.accountId}`}
                  type="button"
                  onClick={() => onFocusAccount(n.accountId)}
                  className="w-full flex items-center justify-between px-2 py-1 rounded bg-[#070d1a] hover:bg-slate-800 text-[11px] cursor-pointer"
                >
                  <span className="font-mono text-cyan-300">
                    {n.accountId} ({n.bank.replace('Bank ', '')})
                  </span>
                  <span className="text-slate-300">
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
