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
  Sparkles,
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
      <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-2xl btn-glow flex items-center justify-center text-white shrink-0">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-white">
              Netra<span className="text-glow-gradient">Graph</span>
            </h1>
            <p className="text-[11px] text-slate-400 font-medium">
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

      <nav className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto">
        <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-400/80">
          Analytics Suite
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
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-cyan-400/20 via-blue-500/20 to-violet-500/20 text-white border border-cyan-300/35 shadow-[0_0_20px_rgba(56,189,248,0.18)]'
                    : 'text-slate-300/90 hover:bg-white/[0.06] hover:text-white border border-transparent'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0 text-cyan-300" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 m-3 rounded-2xl glass-subcard text-xs text-slate-300">
        <p className="font-semibold text-white">MERN • Pure JS Engine</p>
        <p className="mt-0.5 text-[11px] text-slate-400">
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
        className="lg:hidden fixed bottom-4 right-4 z-40 p-3 rounded-full btn-glow shadow-lg"
        aria-label="Open Navigation"
      >
        <Menu className="h-5 w-5" />
      </button>

      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-xs"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-64 shrink-0 border-r border-white/10 bg-[#070e27]/70 backdrop-blur-2xl flex flex-col transform transition-transform lg:transform-none ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {navContent}
      </aside>
    </>
  );
}
