import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, Clock, Layers, Loader2 } from 'lucide-react';
import RiskBadge from '../components/common/RiskBadge';
import NetworkGraph from '../components/graph/NetworkGraph';
import {
  extractApiError,
  getClusterDetails,
  getClusters,
} from '../services/api';

export default function Clusters({ selectedDatasetId, analysisVersion }) {
  const [searchParams] = useSearchParams();
  const initialCluster = searchParams.get('clusterId') || '';

  const [clusters, setClusters] = useState([]);
  const [selectedClusterId, setSelectedClusterId] = useState(initialCluster);
  const [detail, setDetail] = useState(null);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  const loadList = useCallback(async () => {
    if (!selectedDatasetId) return;
    setLoadingList(true);
    setErrorMsg(null);
    try {
      const res = await getClusters(selectedDatasetId);
      const list = res.data || [];
      setClusters(list);
      if (list.length > 0) {
        const match = list.find((c) => c.clusterId === selectedClusterId);
        setSelectedClusterId(match ? match.clusterId : list[0].clusterId);
      } else {
        setSelectedClusterId('');
        setDetail(null);
      }
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setLoadingList(false);
    }
  }, [selectedDatasetId, analysisVersion]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  useEffect(() => {
    if (!selectedDatasetId || !selectedClusterId) return;
    setLoadingDetail(true);
    setErrorMsg(null);
    getClusterDetails(selectedClusterId, selectedDatasetId)
      .then((res) => setDetail(res.data))
      .catch((err) => setErrorMsg(extractApiError(err)))
      .finally(() => setLoadingDetail(false));
  }, [selectedDatasetId, selectedClusterId, analysisVersion]);

  if (loadingList) {
    return (
      <div className="glass-card rounded-2xl p-10 text-center text-sm text-slate-200 flex items-center justify-center gap-2">
        <Loader2 className="h-4 w-4 animate-spin text-cyan-300" />
        Loading suspicious clusters...
      </div>
    );
  }

  if (clusters.length === 0) {
    return (
      <div className="glass-card rounded-3xl p-10 text-center">
        <Layers className="h-10 w-10 text-cyan-300 mx-auto" />
        <h3 className="mt-3 text-base font-semibold text-white">
          No Clusters Detected Yet
        </h3>
        <p className="mt-1 text-sm text-slate-300">
          Run the Full Analysis Pipeline from the header or Dataset Management to detect cross-bank clusters.
        </p>
      </div>
    );
  }

  const c = detail?.cluster;

  return (
    <div className="space-y-5">
      {errorMsg && (
        <div className="p-4 rounded-2xl glass-card border-red-400/40 bg-red-500/10 text-red-200 text-xs flex items-center gap-2">
          <AlertCircle className="h-4 w-4 text-red-300" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-5">
        <div className="glass-card rounded-2xl p-4 space-y-2.5 max-h-[820px] overflow-y-auto">
          <h3 className="text-sm font-semibold text-white pb-2 border-b border-white/10">
            Detected Clusters ({clusters.length})
          </h3>
          {clusters.map((item) => (
            <button
              key={item.clusterId}
              type="button"
              onClick={() => setSelectedClusterId(item.clusterId)}
              className={`w-full text-left p-3 rounded-2xl border transition cursor-pointer ${
                selectedClusterId === item.clusterId
                  ? 'bg-gradient-to-r from-cyan-400/20 to-violet-500/20 border-cyan-300/45 shadow-[0_0_20px_rgba(56,189,248,0.16)]'
                  : 'glass-subcard hover:bg-white/[0.08]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-sm text-cyan-300">
                  {item.clusterId}
                </span>
                <RiskBadge
                  band={item.maxRiskScore >= 70 ? 'High' : 'Medium'}
                  score={item.maxRiskScore}
                />
              </div>
              <p className="text-xs text-slate-200 mt-1.5">
                {item.accountCount} accounts • {item.bankCount} banks • $
                {item.totalAmount.toLocaleString()}
              </p>
              <div className="flex flex-wrap gap-1 mt-2">
                {item.detectedPatterns.map((p) => (
                  <span
                    key={p}
                    className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/10 text-slate-200"
                  >
                    {p}
                  </span>
                ))}
              </div>
            </button>
          ))}
        </div>

        <div className="xl:col-span-3 space-y-5">
          {loadingDetail || !c ? (
            <div className="glass-card rounded-2xl p-12 text-center text-sm text-slate-200 flex items-center justify-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-cyan-300" />
              Loading cluster topology...
            </div>
          ) : (
            <>
              <div className="glass-card rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="text-xl font-mono font-bold text-white">
                        {c.clusterId}
                      </h3>
                      {c.detectedPatterns.map((p) => (
                        <span
                          key={p}
                          className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-red-400/15 text-red-200 border border-red-400/30"
                        >
                          {p}
                        </span>
                      ))}
                    </div>
                    <p className="text-xs text-slate-300/80 mt-1">
                      {c.description}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 rounded-xl glass-subcard">
                    <p className="text-[11px] text-slate-300/80">Accounts</p>
                    <p className="text-lg font-bold text-white">
                      {c.accountCount}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl glass-subcard">
                    <p className="text-[11px] text-slate-300/80">
                      Banks Involved
                    </p>
                    <p className="text-lg font-bold text-cyan-300">
                      {c.bankCount}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl glass-subcard">
                    <p className="text-[11px] text-slate-300/80">
                      Internal Transactions
                    </p>
                    <p className="text-lg font-bold text-white">
                      {c.transactionCount}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl glass-subcard">
                    <p className="text-[11px] text-slate-300/80">
                      Total Internal Amount
                    </p>
                    <p className="text-lg font-bold text-white">
                      ${c.totalAmount.toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div className="p-3 rounded-xl glass-subcard">
                    <p className="font-semibold text-slate-200 mb-1.5">
                      Highest-Risk Accounts
                    </p>
                    <div className="space-y-1.5">
                      {c.highestRiskAccounts.map((h) => (
                        <Link
                          key={h.accountId}
                          to={`/accounts/${h.accountId}`}
                          className="flex items-center justify-between hover:text-cyan-300"
                        >
                          <span className="font-mono text-cyan-300">
                            {h.accountId} ({h.bank.replace('Bank ', '')})
                          </span>
                          <RiskBadge band={h.riskBand} score={h.riskScore} />
                        </Link>
                      ))}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl glass-subcard">
                    <p className="font-semibold text-slate-200 mb-1.5">
                      Identifiable Entry Accounts
                    </p>
                    {c.entryAccounts?.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {c.entryAccounts.map((id) => (
                          <Link
                            key={id}
                            to={`/accounts/${id}`}
                            className="font-mono px-2.5 py-0.5 rounded-full bg-white/10 text-cyan-300 hover:bg-white/20"
                          >
                            {id}
                          </Link>
                        ))}
                      </div>
                    ) : (
                      <p className="text-slate-400">
                        Bidirectional / cyclic entry structure
                      </p>
                    )}
                  </div>

                  <div className="p-3 rounded-xl glass-subcard">
                    <p className="font-semibold text-slate-200 mb-1.5">
                      Identifiable Exit Accounts
                    </p>
                    {c.exitAccounts?.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {c.exitAccounts.map((id) => (
                          <Link
                            key={id}
                            to={`/accounts/${id}`}
                            className="font-mono px-2.5 py-0.5 rounded-full bg-white/10 text-amber-300 hover:bg-white/20"
                          >
                            {id}
                          </Link>
                        ))}
                      </div>
                    ) : (
                      <p className="text-slate-400">
                        Cyclic / multi-exit structure
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <NetworkGraph
                nodes={detail.subgraph.nodes}
                edges={detail.subgraph.edges}
                layoutName="cose"
                heightClass="h-[420px]"
              />

              <div className="glass-card rounded-2xl p-5">
                <h4 className="text-sm font-semibold text-white flex items-center gap-2 mb-3">
                  <Clock className="h-4 w-4 text-cyan-300" />
                  Supporting Cluster Transaction Timeline ({detail.timelineTransactions.length})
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
                      {detail.timelineTransactions.map((t) => (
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
                          <td className="py-2 pr-3 font-mono">
                            <Link
                              to={`/accounts/${t.fromAccount}`}
                              className="hover:text-cyan-300"
                            >
                              {t.fromAccount}
                            </Link>{' '}
                            →{' '}
                            <Link
                              to={`/accounts/${t.toAccount}`}
                              className="hover:text-cyan-300"
                            >
                              {t.toAccount}
                            </Link>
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
            </>
          )}
        </div>
      </div>
    </div>
  );
}
