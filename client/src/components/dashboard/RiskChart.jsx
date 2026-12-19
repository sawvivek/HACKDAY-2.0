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

const RISK_COLORS = {
  High: '#ef4444',
  Medium: '#f59e0b',
  Low: '#10b981',
};

const TYPE_COLOR = '#38bdf8';

export function RiskDistributionChart({ data = [] }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-5">
      <h4 className="text-sm font-semibold text-white">
        Risk Score Distribution
      </h4>
      <p className="text-xs text-slate-400 mt-0.5">
        Account breakdown across Low (0–39), Medium (40–69), and High (70–100) bands
      </p>
      <div className="h-64 mt-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="band" stroke="#94a3b8" fontSize={12} />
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
            <Bar dataKey="count" name="Accounts" radius={[6, 6, 0, 0]}>
              {data.map((entry) => (
                <Cell
                  key={entry.band}
                  fill={RISK_COLORS[entry.band] || '#38bdf8'}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function AccountTypeDistributionChart({ data = [] }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-5">
      <h4 className="text-sm font-semibold text-white">
        Account Type Distribution
      </h4>
      <p className="text-xs text-slate-400 mt-0.5">
        Bank-visible onboarding categories (Individual, Merchant, Payroll, Utility, Gateway)
      </p>
      <div className="h-64 mt-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="accountType" stroke="#94a3b8" fontSize={12} />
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
            <Bar
              dataKey="count"
              name="Accounts"
              fill={TYPE_COLOR}
              radius={[6, 6, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
