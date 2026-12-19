import { memo } from 'react';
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
import { useTheme } from '../../context/ThemeContext';

export const TransactionsByBankChart = memo(function TransactionsByBankChart({
  data = [],
}) {
  const { themeMeta } = useTheme();
  const tooltipStyle = {
    backgroundColor: themeMeta.tooltipBg,
    borderColor: themeMeta.tooltipBorder,
    borderRadius: '12px',
    fontSize: '12px',
    color: themeMeta.tooltipText,
    backdropFilter: 'blur(12px)',
  };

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
            <CartesianGrid strokeDasharray="3 3" stroke={themeMeta.chartGrid} />
            <XAxis dataKey="bank" stroke={themeMeta.chartAxis} fontSize={12} />
            <YAxis stroke={themeMeta.chartAxis} fontSize={12} />
            <Tooltip contentStyle={tooltipStyle} />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
            <Bar
              dataKey="outgoingTransactions"
              name="Outgoing Txns"
              fill={themeMeta.barPrimary}
              radius={[8, 8, 0, 0]}
            />
            <Bar
              dataKey="accounts"
              name="Accounts"
              fill={themeMeta.barSecondary}
              radius={[8, 8, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
});

export const ActivityTimelineChart = memo(function ActivityTimelineChart({
  data = [],
}) {
  const { themeMeta } = useTheme();
  const tooltipStyle = {
    backgroundColor: themeMeta.tooltipBg,
    borderColor: themeMeta.tooltipBorder,
    borderRadius: '12px',
    fontSize: '12px',
    color: themeMeta.tooltipText,
    backdropFilter: 'blur(12px)',
  };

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
                <stop
                  offset="5%"
                  stopColor={themeMeta.barPrimary}
                  stopOpacity={0.45}
                />
                <stop
                  offset="65%"
                  stopColor={themeMeta.barSecondary}
                  stopOpacity={0.18}
                />
                <stop
                  offset="95%"
                  stopColor={themeMeta.barSecondary}
                  stopOpacity={0.02}
                />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke={themeMeta.chartGrid} />
            <XAxis
              dataKey="date"
              stroke={themeMeta.chartAxis}
              fontSize={11}
              tickFormatter={(d) => String(d).slice(5)}
            />
            <YAxis stroke={themeMeta.chartAxis} fontSize={12} />
            <Tooltip contentStyle={tooltipStyle} />
            <Area
              type="monotone"
              dataKey="transactions"
              name="Transactions"
              stroke={themeMeta.barPrimary}
              strokeWidth={2.5}
              fillOpacity={1}
              fill="url(#txnGrad)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
});

export const BaselineComparisonChart = memo(function BaselineComparisonChart({
  data = [],
}) {
  const { themeMeta } = useTheme();
  const tooltipStyle = {
    backgroundColor: themeMeta.tooltipBg,
    borderColor: themeMeta.tooltipBorder,
    borderRadius: '12px',
    fontSize: '12px',
    color: themeMeta.tooltipText,
    backdropFilter: 'blur(12px)',
  };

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
            <CartesianGrid strokeDasharray="3 3" stroke={themeMeta.chartGrid} />
            <XAxis
              dataKey="method"
              stroke={themeMeta.chartAxis}
              fontSize={11}
            />
            <YAxis domain={[0, 1]} stroke={themeMeta.chartAxis} fontSize={12} />
            <Tooltip contentStyle={tooltipStyle} />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
            <Bar
              dataKey="precision"
              name="Precision"
              fill={themeMeta.barPrimary}
              radius={[6, 6, 0, 0]}
            />
            <Bar
              dataKey="recall"
              name="Recall"
              fill={themeMeta.barSecondary}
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
});
