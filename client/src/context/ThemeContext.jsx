import { createContext, useContext, useEffect, useMemo, useState } from 'react';

export const THEMES = {
  cosmic: {
    id: 'cosmic',
    label: 'Cosmic Blue',
    swatch: 'from-cyan-400 via-blue-500 to-violet-500',
    isLight: false,
    chartAxis: '#cbd5e1',
    chartGrid: 'rgba(255, 255, 255, 0.08)',
    tooltipBg: 'rgba(8, 15, 38, 0.92)',
    tooltipBorder: 'rgba(255, 255, 255, 0.16)',
    tooltipText: '#f8fafc',
    barPrimary: '#38bdf8',
    barSecondary: '#8b5cf6',
    cyLabelColor: '#f1f5f9',
    cyLabelBg: '#05091a',
    cyEdgeColor: '#64748b',
    cyCrossEdgeColor: '#38bdf8',
    backdropOpacity: 0.42,
    backdropFilter: 'none',
    backdropScrim:
      'linear-gradient(125deg, rgba(4, 8, 23, 0.84) 0%, rgba(9, 19, 48, 0.56) 55%, rgba(7, 13, 34, 0.72) 100%)',
  },
  emerald: {
    id: 'emerald',
    label: 'Emerald Cyber',
    swatch: 'from-emerald-400 via-teal-400 to-cyan-500',
    isLight: false,
    chartAxis: '#cbd5e1',
    chartGrid: 'rgba(255, 255, 255, 0.08)',
    tooltipBg: 'rgba(5, 24, 24, 0.92)',
    tooltipBorder: 'rgba(52, 211, 153, 0.25)',
    tooltipText: '#ecfdf5',
    barPrimary: '#34d399',
    barSecondary: '#22d3ee',
    cyLabelColor: '#ecfdf5',
    cyLabelBg: '#041414',
    cyEdgeColor: '#64748b',
    cyCrossEdgeColor: '#34d399',
    backdropOpacity: 0.38,
    backdropFilter: 'hue-rotate(-35deg) saturate(1.15)',
    backdropScrim:
      'linear-gradient(125deg, rgba(3, 18, 17, 0.85) 0%, rgba(6, 33, 34, 0.58) 55%, rgba(4, 21, 26, 0.74) 100%)',
  },
  violet: {
    id: 'violet',
    label: 'Solar Violet',
    swatch: 'from-pink-400 via-fuchsia-500 to-indigo-500',
    isLight: false,
    chartAxis: '#e2e8f0',
    chartGrid: 'rgba(255, 255, 255, 0.08)',
    tooltipBg: 'rgba(22, 10, 38, 0.92)',
    tooltipBorder: 'rgba(232, 121, 249, 0.25)',
    tooltipText: '#fdf4ff',
    barPrimary: '#e879f9',
    barSecondary: '#fb923c',
    cyLabelColor: '#fdf4ff',
    cyLabelBg: '#120722',
    cyEdgeColor: '#64748b',
    cyCrossEdgeColor: '#e879f9',
    backdropOpacity: 0.38,
    backdropFilter: 'hue-rotate(48deg) saturate(1.2)',
    backdropScrim:
      'linear-gradient(125deg, rgba(13, 5, 26, 0.85) 0%, rgba(25, 10, 50, 0.58) 55%, rgba(16, 7, 35, 0.74) 100%)',
  },
  arctic: {
    id: 'arctic',
    label: 'Arctic Light',
    swatch: 'from-sky-400 via-blue-500 to-indigo-600',
    isLight: true,
    chartAxis: '#334155',
    chartGrid: 'rgba(15, 23, 42, 0.1)',
    tooltipBg: 'rgba(255, 255, 255, 0.95)',
    tooltipBorder: 'rgba(15, 23, 42, 0.14)',
    tooltipText: '#0f172a',
    barPrimary: '#0284c7',
    barSecondary: '#6366f1',
    cyLabelColor: '#0f172a',
    cyLabelBg: '#f1f5f9',
    cyEdgeColor: '#94a3b8',
    cyCrossEdgeColor: '#0284c7',
    backdropOpacity: 0.16,
    backdropFilter: 'saturate(0.85) contrast(1.04)',
    backdropScrim:
      'linear-gradient(125deg, rgba(238, 246, 255, 0.88) 0%, rgba(224, 238, 255, 0.74) 55%, rgba(237, 233, 254, 0.84) 100%)',
  },
};

export const BACKDROPS = {
  globe: {
    id: 'globe',
    label: 'Command Ops',
    image: '/backgrounds/command-globe.jpg',
  },
  glass: {
    id: 'glass',
    label: 'Holo Glass',
    image: '/backgrounds/holographic-glass.jpg',
  },
  mesh: {
    id: 'mesh',
    label: 'Minimal Mesh',
    image: null,
  },
};

const THEME_ORDER = ['cosmic', 'emerald', 'violet', 'arctic'];
const BACKDROP_ORDER = ['globe', 'glass', 'mesh'];
const STORAGE_KEY = 'netragraph-theme';
const BACKDROP_STORAGE_KEY = 'netragraph-backdrop';

const ThemeContext = createContext({
  theme: 'cosmic',
  themeMeta: THEMES.cosmic,
  backdrop: 'globe',
  backdropMeta: BACKDROPS.globe,
  setTheme: () => {},
  cycleTheme: () => {},
  setBackdrop: () => {},
  cycleBackdrop: () => {},
});

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved && THEMES[saved] ? saved : 'cosmic';
    } catch {
      return 'cosmic';
    }
  });

  const [backdrop, setBackdrop] = useState(() => {
    try {
      const saved = localStorage.getItem(BACKDROP_STORAGE_KEY);
      return saved && BACKDROPS[saved] ? saved : 'globe';
    } catch {
      return 'globe';
    }
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.backdrop = backdrop;
    try {
      localStorage.setItem(BACKDROP_STORAGE_KEY, backdrop);
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, [backdrop]);

  const value = useMemo(() => {
    const themeMeta = THEMES[theme] || THEMES.cosmic;
    const backdropMeta = BACKDROPS[backdrop] || BACKDROPS.globe;
    const cycleTheme = () => {
      setTheme((prev) => {
        const idx = THEME_ORDER.indexOf(prev);
        return THEME_ORDER[(idx + 1) % THEME_ORDER.length];
      });
    };
    const cycleBackdrop = () => {
      setBackdrop((prev) => {
        const idx = BACKDROP_ORDER.indexOf(prev);
        return BACKDROP_ORDER[(idx + 1) % BACKDROP_ORDER.length];
      });
    };
    return {
      theme,
      themeMeta,
      backdrop,
      backdropMeta,
      setTheme,
      cycleTheme,
      setBackdrop,
      cycleBackdrop,
    };
  }, [theme, backdrop]);

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
