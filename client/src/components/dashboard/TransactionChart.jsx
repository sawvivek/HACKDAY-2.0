import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const TOOLTIP_STYLE = {
  backgroundColor: 'rgba(8, 15, 38, 0.92)',
  borderColor: 'rgba(255, 255, 255, 0.16)',
  borderRadius: '12px',
  fontSize: '12px',
  color: '#f8fafc',
  backdropFilter: 'blur(12px)',
};

export function TransactionsByBankChart({ data = [] }) {
  return (
    <div className="glass-card rounded-2xl p-5">
      <h4 className="text-sm font-semibold text-white">
        Transactions &amp; Accounts by Fictional Bank
      </h4>
      <p className="text-xs text-slate-300/75 mt-0.5">
        Outgoing transaction volume across Bank Alpha through Bank Epsilon
      </p>
      <div className="h-64 mt-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="rgba(255,255,255,0.08)"
            />
            <XAxis dataKey="bank" stroke="#cbd5e1" fontSize={12} />
            <YAxis stroke="#cbd5e1" fontSize={12} />
            <Tooltip contentStyle={TOOLTIP_STYLE} />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
            <Bar
              dataKey="outgoingTransactions"
              name="Outgoing Txns"
              fill="#38bdf8"
              radius={[8, 8, 0, 0]}
            />
            <Bar
              dataKey="accounts"
              name="Accounts"
              fill="#8b5cf6"
              radius={[8, 8, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function ActivityTimelineChart({ data = [] }) {
  return (
    <div className="glass-card rounded-2xl p-5">
      <h4 className="text-sm font-semibold text-white">
        Transaction Activity Timeline
      </h4>
      <p className="text-xs text-slate-300/75 mt-0.5">
        Daily synthetic transaction counts over the simulation window
      </p>
      <div className="h-64 mt-4">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data}>
            <defs>
              <linearGradient id="txnGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.45} />
                <stop offset="65%" stopColor="#8b5cf6" stopOpacity={0.18} />
                <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="rgba(255,255,255,0.08)"
            />
            <XAxis
              dataKey="date"
              stroke="#cbd5e1"
              fontSize={11}
              tickFormatter={(d) => String(d).slice(5)}
            />
            <YAxis stroke="#cbd5e1" fontSize={12} />
            <Tooltip contentStyle={TOOLTIP_STYLE} />
            <Area
              type="monotone"
              dataKey="transactions"
              name="Transactions"
              stroke="#38bdf8"
              strokeWidth={2.5}
              fillOpacity={1}
              fill="url(#txnGrad)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function BaselineComparisonChart({ data = [] }) {
  return (
    <div className="glass-card rounded-2xl p-5">
      <h4 className="text-sm font-semibold text-white">
        Baseline vs Ablation vs Proposed Detection
      </h4>
      <p className="text-xs text-slate-300/75 mt-0.5">
        Precision, Recall, and F1-Score comparison computed from isolated ground-truth labels
      </p>
      <div className="h-64 mt-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="rgba(255,255,255,0.08)"
            />
            <XAxis dataKey="method" stroke="#cbd5e1" fontSize={11} />
            <YAxis domain={[0, 1]} stroke="#cbd5e1" fontSize={12} />
            <Tooltip contentStyle={TOOLTIP_STYLE} />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
            <Bar
              dataKey="precision"
              name="Precision"
              fill="#38bdf8"
              radius={[6, 6, 0, 0]}
            />
            <Bar
              dataKey="recall"
              name="Recall"
              fill="#818cf8"
              radius={[6, 6, 0, 0]}
            />
            <Bar
              dataKey="f1Score"
              name="F1-Score"
              fill="#34d399"
              radius={[6, 6, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
