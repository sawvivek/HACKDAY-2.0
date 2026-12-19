import { memo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTheme } from '../../context/ThemeContext';

const RISK_COLORS = {
  High: '#f87171',
  Medium: '#fbbf24',
  Low: '#34d399',
};

export const RiskDistributionChart = memo(function RiskDistributionChart({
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
        Risk Score Distribution
      </h4>
      <p className="text-xs text-slate-300/75 mt-0.5">
        Account breakdown across Low (0–39), Medium (40–69), and High (70–100) bands
      </p>
      <div className="h-64 mt-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke={themeMeta.chartGrid} />
            <XAxis dataKey="band" stroke={themeMeta.chartAxis} fontSize={12} />
            <YAxis stroke={themeMeta.chartAxis} fontSize={12} />
            <Tooltip contentStyle={tooltipStyle} />
            <Bar dataKey="count" name="Accounts" radius={[8, 8, 0, 0]}>
              {data.map((entry) => (
                <Cell
                  key={entry.band}
                  fill={RISK_COLORS[entry.band] || themeMeta.barPrimary}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
});

export const AccountTypeDistributionChart = memo(
  function AccountTypeDistributionChart({ data = [] }) {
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
          Account Type Distribution
        </h4>
        <p className="text-xs text-slate-300/75 mt-0.5">
          Bank-visible onboarding categories (Individual, Merchant, Payroll, Utility, Gateway)
        </p>
        <div className="h-64 mt-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data}>
              <defs>
                <linearGradient id="typeBarGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={themeMeta.barPrimary} />
                  <stop offset="100%" stopColor={themeMeta.barSecondary} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={themeMeta.chartGrid} />
              <XAxis
                dataKey="accountType"
                stroke={themeMeta.chartAxis}
                fontSize={12}
              />
              <YAxis stroke={themeMeta.chartAxis} fontSize={12} />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar
                dataKey="count"
                name="Accounts"
                fill="url(#typeBarGrad)"
                radius={[8, 8, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  }
);
