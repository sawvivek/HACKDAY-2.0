import { NavLink } from 'react-router-dom';
import {
  Activity,
  Database,
  Info,
  Network,
  ShieldAlert,
  Users,
  Layers,
  BarChart3,
  ListChecks,
} from 'lucide-react';

const navItems = [
  { to: '/', label: 'Overview', icon: Activity, ready: true },
  { to: '/network', label: 'Network Graph', icon: Network, ready: true },
  { to: '/datasets', label: 'Dataset Management', icon: Database, ready: true },
  { to: '/about', label: 'About & Limitations', icon: Info, ready: true },
];

const upcomingItems = [
  { label: 'Account Investigation', icon: Users, phase: 'Phase 3+' },
  { label: 'Cluster Investigation', icon: Layers, phase: 'Phase 4+' },
  { label: 'Evaluation Metrics', icon: BarChart3, phase: 'Phase 5+' },
  { label: 'Review Queue', icon: ListChecks, phase: 'Phase 6+' },
];

export default function Sidebar() {
  return (
    <aside className="w-64 shrink-0 border-r border-slate-800/80 bg-[#0b1324] flex flex-col">
      <div className="px-5 py-5 border-b border-slate-800/80 flex items-center gap-3">
        <div className="h-9 w-9 rounded-lg bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-cyan-400">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-base font-semibold tracking-tight text-white">
            NetraGraph
          </h1>
          <p className="text-[11px] uppercase tracking-wider text-cyan-400/80 font-medium">
            Graph Risk Intelligence
          </p>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-6 overflow-y-auto">
        <div>
          <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Active Modules (Phases 1–2)
          </p>
          <div className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                        : 'text-slate-300 hover:bg-slate-800/60 hover:text-white border border-transparent'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        </div>

        <div>
          <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Upcoming Pipeline Modules
          </p>
          <div className="space-y-1">
            {upcomingItems.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="flex items-center justify-between px-3 py-2 rounded-lg text-xs text-slate-500 border border-slate-800/40 bg-slate-900/30"
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-3.5 w-3.5" />
                    {item.label}
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                    {item.phase}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </nav>

      <div className="p-4 border-t border-slate-800/80 text-xs text-slate-400">
        <p className="font-medium text-slate-300">MERN Stack • JS Analytics</p>
        <p className="mt-0.5 text-slate-500">Phase 2: Graph &amp; Features</p>
      </div>
    </aside>
  );
}
