import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Database,
  Info,
  Layers,
  ListChecks,
  Menu,
  Network,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';

const navItems = [
  { to: '/', label: 'Overview', icon: Activity },
  { to: '/network', label: 'Network Graph', icon: Network },
  { to: '/accounts', label: 'Account Investigation', icon: Users },
  { to: '/clusters', label: 'Cluster Investigation', icon: Layers },
  { to: '/evaluation', label: 'Evaluation Metrics', icon: BarChart3 },
  { to: '/review-queue', label: 'Review Queue', icon: ListChecks },
  { to: '/datasets', label: 'Dataset Management', icon: Database },
  { to: '/about', label: 'About & Limitations', icon: Info },
];

export default function Sidebar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navContent = (
    <>
      <div className="px-5 py-5 border-b border-slate-800/80 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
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
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Analytics Modules
        </p>
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={() => setMobileOpen(false)}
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
      </nav>

      <div className="p-4 border-t border-slate-800/80 text-xs text-slate-400">
        <p className="font-medium text-slate-300">MERN Stack • JS Engine</p>
        <p className="mt-0.5 text-[11px] text-slate-500">
          5 Fictional Banks • Synthetic Demo
        </p>
      </div>
    </>
  );

  return (
    <>
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        className="lg:hidden fixed bottom-4 right-4 z-40 p-3 rounded-full bg-cyan-500 text-slate-950 shadow-lg"
        aria-label="Open Navigation"
      >
        <Menu className="h-5 w-5" />
      </button>

      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/60"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-64 shrink-0 border-r border-slate-800/80 bg-[#0b1324] flex flex-col transform transition-transform lg:transform-none ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {navContent}
      </aside>
    </>
  );
}
