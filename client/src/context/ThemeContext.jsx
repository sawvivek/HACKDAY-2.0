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
  },
};

const THEME_ORDER = ['cosmic', 'emerald', 'violet', 'arctic'];
const STORAGE_KEY = 'netragraph-theme';

const ThemeContext = createContext({
  theme: 'cosmic',
  themeMeta: THEMES.cosmic,
  setTheme: () => {},
  cycleTheme: () => {},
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

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, [theme]);

  const value = useMemo(() => {
    const themeMeta = THEMES[theme] || THEMES.cosmic;
    const cycleTheme = () => {
      setTheme((prev) => {
        const idx = THEME_ORDER.indexOf(prev);
        return THEME_ORDER[(idx + 1) % THEME_ORDER.length];
      });
    };
    return { theme, themeMeta, setTheme, cycleTheme };
  }, [theme]);

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
