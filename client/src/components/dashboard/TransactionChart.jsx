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

export function TransactionsByBankChart({ data = [] }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-5">
      <h4 className="text-sm font-semibold text-white">
        Transactions &amp; Accounts by Fictional Bank
      </h4>
      <p className="text-xs text-slate-400 mt-0.5">
        Outgoing transaction volume across Bank Alpha through Bank Epsilon
      </p>
      <div className="h-64 mt-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="bank" stroke="#94a3b8" fontSize={12} />
            <YAxis stroke="#94a3b8" fontSize={12} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#070d1a',
                borderColor: '#334155',
                borderRadius: '8px',
                fontSize: '12px',
                color: '#f8fafc',
              }}
            />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
            <Bar
              dataKey="outgoingTransactions"
              name="Outgoing Txns"
              fill="#22d3ee"
              radius={[6, 6, 0, 0]}
            />
            <Bar
              dataKey="accounts"
              name="Accounts"
              fill="#3b82f6"
              radius={[6, 6, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function ActivityTimelineChart({ data = [] }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-5">
      <h4 className="text-sm font-semibold text-white">
        Transaction Activity Timeline
      </h4>
      <p className="text-xs text-slate-400 mt-0.5">
        Daily synthetic transaction counts over the simulation window
      </p>
      <div className="h-64 mt-4">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data}>
            <defs>
              <linearGradient id="txnGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#22d3ee" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis
              dataKey="date"
              stroke="#94a3b8"
              fontSize={11}
              tickFormatter={(d) => String(d).slice(5)}
            />
            <YAxis stroke="#94a3b8" fontSize={12} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#070d1a',
                borderColor: '#334155',
                borderRadius: '8px',
                fontSize: '12px',
                color: '#f8fafc',
              }}
            />
            <Area
              type="monotone"
              dataKey="transactions"
              name="Transactions"
              stroke="#22d3ee"
              strokeWidth={2}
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
    <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-5">
      <h4 className="text-sm font-semibold text-white">
        Baseline vs Ablation vs Proposed Detection
      </h4>
      <p className="text-xs text-slate-400 mt-0.5">
        Precision, Recall, and F1-Score comparison computed from isolated ground-truth labels
      </p>
      <div className="h-64 mt-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="method" stroke="#94a3b8" fontSize={11} />
            <YAxis domain={[0, 1]} stroke="#94a3b8" fontSize={12} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#070d1a',
                borderColor: '#334155',
                borderRadius: '8px',
                fontSize: '12px',
                color: '#f8fafc',
              }}
            />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
            <Bar
              dataKey="precision"
              name="Precision"
              fill="#22d3ee"
              radius={[4, 4, 0, 0]}
            />
            <Bar
              dataKey="recall"
              name="Recall"
              fill="#3b82f6"
              radius={[4, 4, 0, 0]}
            />
            <Bar
              dataKey="f1Score"
              name="F1-Score"
              fill="#10b981"
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
