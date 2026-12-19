import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Clock,
  FileText,
  Loader2,
  Search,
} from 'lucide-react';
import RiskBadge from '../components/common/RiskBadge';
import RiskScoreBreakdown from '../components/accounts/RiskScoreBreakdown';
import { extractApiError, getDetailedAccountAnalysis } from '../services/api';

function FeatureItem({ label, value }) {
  return (
    <div className="p-3 rounded-xl glass-subcard">
      <p className="text-[11px] text-slate-300/80">{label}</p>
      <p className="text-sm font-mono font-semibold text-white mt-0.5">
        {value}
      </p>
    </div>
  );
}

export default function AccountDetails({ selectedDatasetId, analysisVersion }) {
  const { accountId } = useParams();
  const navigate = useNavigate();
  const [jumpId, setJumpId] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);

  function handleQuickJump(e) {
    e.preventDefault();
    const cleaned = jumpId.trim().toUpperCase();
    if (cleaned && cleaned !== accountId) {
      navigate(`/accounts/${cleaned}`);
      setJumpId('');
    }
  }

  useEffect(() => {
    if (!selectedDatasetId || !accountId) return;
    setLoading(true);
    setErrorMsg(null);
    getDetailedAccountAnalysis(accountId, selectedDatasetId)
      .then((res) => setData(res.data))
      .catch((err) => setErrorMsg(extractApiError(err)))
      .finally(() => setLoading(false));
  }, [accountId, selectedDatasetId, analysisVersion]);

  if (loading) {
    return (
      <div className="glass-card rounded-2xl p-12 text-center text-sm text-slate-200 flex items-center justify-center gap-2">
        <Loader2 className="h-4 w-4 animate-spin text-cyan-300" />
        Loading investigation profile for {accountId}...
      </div>
    );
  }

  if (errorMsg || !data) {
    return (
      <div className="space-y-4">
        <Link
          to="/accounts"
          className="inline-flex items-center gap-1.5 text-xs text-cyan-300 hover:text-cyan-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Accounts
        </Link>
        <div className="p-4 rounded-2xl glass-card border-red-400/40 bg-red-500/10 text-red-200 text-sm flex items-center gap-2">
          <AlertCircle className="h-5 w-5 text-red-300" />
          <span>{errorMsg || 'Account data not found.'}</span>
        </div>
      </div>
    );
  }

  const {
    account,
    features,
    prediction,
    supportingTransactions,
    incomingNeighbours,
    outgoingNeighbours,
    recentTransactions,
  } = data;

  const ff = features?.financialFeatures;
  const tf = features?.timingFeatures;
  const nf = features?.networkFeatures;
  const gf = features?.graphFeatures;
  const ah = features?.accountHistoryFeatures;

  return (
    <div className="space-y-6">
      <div className="glass-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/accounts"
            className="btn-glass p-2.5 rounded-full"
            title="Back to Accounts"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h3 className="text-2xl font-mono font-bold text-white">
                {account.accountId}
              </h3>
              {prediction && (
                <RiskBadge
                  band={prediction.riskBand}
                  score={prediction.riskScore}
                />
              )}
              {prediction?.clusterId && (
                <Link
                  to={`/clusters?clusterId=${prediction.clusterId}`}
                  className="text-xs font-mono px-3 py-0.5 rounded-full bg-cyan-400/15 text-cyan-200 border border-cyan-300/35 hover:bg-cyan-400/25"
                >
                  Cluster {prediction.clusterId}
                </Link>
              )}
            </div>
            <p className="text-xs text-slate-300/80 mt-1">
              {account.bank} • {account.accountType} • Opened{' '}
              {new Date(account.openDate).toISOString().slice(0, 10)} (
              {ah?.accountAgeDays ?? 'N/A'} days old)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <form onSubmit={handleQuickJump} className="flex items-center gap-1.5">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2" />
              <input
                type="text"
                placeholder="Jump to Account ID"
                value={jumpId}
                onChange={(e) => setJumpId(e.target.value)}
                className="w-40 glass-input rounded-full pl-8 pr-3 py-1.5 text-xs font-mono"
              />
            </div>
            <button
              type="submit"
              className="btn-glass px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer"
            >
              Go
            </button>
          </form>

          {(prediction?.detectedPatterns || []).map((pat) => (
            <span
              key={pat}
              className="text-xs font-mono px-3 py-1 rounded-full bg-red-400/15 text-red-200 border border-red-400/30"
            >
              {pat}
            </span>
          ))}
        </div>
      </div>

      <RiskScoreBreakdown prediction={prediction} />

      {features && (
        <div className="glass-card rounded-2xl p-5 space-y-4">
          <h4 className="text-sm font-semibold text-white flex items-center gap-2">
            <Clock className="h-4 w-4 text-cyan-300" />
            Extracted Financial, Timing, Graph &amp; Network Features
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <FeatureItem
              label="Total Incoming"
              value={`$${ff.totalIncomingAmount.toLocaleString()}`}
            />
            <FeatureItem
              label="Total Outgoing"
              value={`$${ff.totalOutgoingAmount.toLocaleString()}`}
            />
            <FeatureItem
              label="Pass-Through Ratio"
              value={ff.passThroughRatio}
            />
            <FeatureItem
              label="Median Dwell (FIFO)"
              value={
                tf.estimatedMedianDwellHours !== null
                  ? `${tf.estimatedMedianDwellHours} hrs`
                  : 'N/A'
              }
            />
            <FeatureItem
              label="Fast Forwarding (<=4h)"
              value={`${Math.round(tf.fastForwardingRatio * 100)}%`}
            />
            <FeatureItem
              label="Cross-Bank Ratio"
              value={`${Math.round(nf.crossBankTransactionRatio * 100)}%`}
            />
            <FeatureItem
              label="In / Out Degree"
              value={`${gf.inDegree} / ${gf.outDegree}`}
            />
            <FeatureItem
              label="Unique In / Out"
              value={`${gf.uniqueIncomingCounterparties} / ${gf.uniqueOutgoingCounterparties}`}
            />
            <FeatureItem
              label="Repeat Counterparty"
              value={`${Math.round(nf.repeatCounterpartyRatio * 100)}%`}
            />
            <FeatureItem
              label="Amount Regularity"
              value={ff.amountRegularity}
            />
            <FeatureItem
              label="Max 6h Burst Txns"
              value={tf.shortWindowTxnsCount}
            />
            <FeatureItem
              label="Distinct Banks"
              value={nf.distinctBanksInvolved}
            />
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card rounded-2xl p-5">
          <h4 className="text-sm font-semibold text-white flex items-center gap-2 mb-3">
            <ArrowDownLeft className="h-4 w-4 text-emerald-300" />
            Incoming Counterparties ({incomingNeighbours.length})
          </h4>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {incomingNeighbours.length === 0 ? (
              <p className="text-xs text-slate-300/80">
                No incoming counterparties.
              </p>
            ) : (
              incomingNeighbours.map((n) => (
                <Link
                  key={n.accountId}
                  to={`/accounts/${n.accountId}`}
                  className="p-2.5 rounded-xl glass-subcard hover:bg-white/10 flex items-center justify-between text-xs transition"
                >
                  <div>
                    <span className="font-mono font-semibold text-cyan-300">
                      {n.accountId}
                    </span>
                    <span className="text-slate-300/80 ml-2">
                      {n.bank} • {n.accountType}
                    </span>
                  </div>
                  <span className="font-mono text-slate-100">
                    {n.transactionCount}x • ${n.totalAmount.toLocaleString()}
                  </span>
                </Link>
              ))
            )}
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <h4 className="text-sm font-semibold text-white flex items-center gap-2 mb-3">
            <ArrowUpRight className="h-4 w-4 text-amber-300" />
            Outgoing Counterparties ({outgoingNeighbours.length})
          </h4>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {outgoingNeighbours.length === 0 ? (
              <p className="text-xs text-slate-300/80">
                No outgoing counterparties.
              </p>
            ) : (
              outgoingNeighbours.map((n) => (
                <Link
                  key={n.accountId}
                  to={`/accounts/${n.accountId}`}
                  className="p-2.5 rounded-xl glass-subcard hover:bg-white/10 flex items-center justify-between text-xs transition"
                >
                  <div>
                    <span className="font-mono font-semibold text-cyan-300">
                      {n.accountId}
                    </span>
                    <span className="text-slate-300/80 ml-2">
                      {n.bank} • {n.accountType}
                    </span>
                  </div>
                  <span className="font-mono text-slate-100">
                    {n.transactionCount}x • ${n.totalAmount.toLocaleString()}
                  </span>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>

      {supportingTransactions.length > 0 && (
        <div className="glass-card rounded-2xl p-5 border-amber-400/35">
          <h4 className="text-sm font-semibold text-amber-200 flex items-center gap-2 mb-3">
            <FileText className="h-4 w-4 text-amber-300" />
            Supporting Pattern Evidence Transactions ({supportingTransactions.length})
          </h4>
          <div className="overflow-x-auto max-h-72 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-300 border-b border-white/10 sticky top-0 glass-panel backdrop-blur-md z-10">
                <tr>
                  <th className="py-2 pr-3">Txn ID</th>
                  <th className="py-2 pr-3">Timestamp</th>
                  <th className="py-2 pr-3">From → To</th>
                  <th className="py-2 pr-3">Banks</th>
                  <th className="py-2 pr-3">Amount</th>
                  <th className="py-2">Channel</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {supportingTransactions.map((t) => (
                  <tr key={t.transactionId} className="text-slate-100">
                    <td className="py-2 pr-3 font-mono text-amber-300">
                      {t.transactionId}
                    </td>
                    <td className="py-2 pr-3 font-mono text-slate-300/80">
                      {new Date(t.timestamp)
                        .toISOString()
                        .replace('T', ' ')
                        .slice(0, 19)}
                    </td>
                    <td className="py-2 pr-3 font-mono">
                      {t.fromAccount} → {t.toAccount}
                    </td>
                    <td className="py-2 pr-3 text-slate-300/80">
                      {t.fromBank.replace('Bank ', '')} →{' '}
                      {t.toBank.replace('Bank ', '')}
                    </td>
                    <td className="py-2 pr-3 font-mono font-semibold">
                      ${t.amount.toLocaleString()}
                    </td>
                    <td className="py-2 text-slate-300/80">{t.channel}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="glass-card rounded-2xl p-5">
        <h4 className="text-sm font-semibold text-white mb-3">
          Recent Transaction History ({recentTransactions.length})
        </h4>
        <div className="overflow-x-auto max-h-72 overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-slate-300 border-b border-white/10 sticky top-0 glass-panel backdrop-blur-md z-10">
              <tr>
                <th className="py-2 pr-3">Txn ID</th>
                <th className="py-2 pr-3">Timestamp</th>
                <th className="py-2 pr-3">Direction</th>
                <th className="py-2 pr-3">Counterparty</th>
                <th className="py-2 pr-3">Amount</th>
                <th className="py-2">Channel</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {recentTransactions.map((t) => {
                const isIncoming = t.toAccount === account.accountId;
                return (
                  <tr key={t.transactionId} className="text-slate-100">
                    <td className="py-2 pr-3 font-mono text-cyan-300">
                      {t.transactionId}
                    </td>
                    <td className="py-2 pr-3 font-mono text-slate-300/80">
                      {new Date(t.timestamp)
                        .toISOString()
                        .replace('T', ' ')
                        .slice(0, 19)}
                    </td>
                    <td className="py-2 pr-3">
                      <span
                        className={
                          isIncoming ? 'text-emerald-300' : 'text-amber-300'
                        }
                      >
                        {isIncoming ? 'INCOMING' : 'OUTGOING'}
                      </span>
                    </td>
                    <td className="py-2 pr-3 font-mono">
                      <Link
                        to={`/accounts/${isIncoming ? t.fromAccount : t.toAccount}`}
                        className="text-cyan-300 hover:underline"
                      >
                        {isIncoming ? t.fromAccount : t.toAccount}
                      </Link>{' '}
                      <span className="text-slate-400">
                        ({isIncoming ? t.fromBank : t.toBank})
                      </span>
                    </td>
                    <td className="py-2 pr-3 font-mono font-medium">
                      ${t.amount.toLocaleString()}
                    </td>
                    <td className="py-2 text-slate-300/80">{t.channel}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
