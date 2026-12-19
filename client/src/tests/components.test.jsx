import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import ErrorBoundary from '../components/common/ErrorBoundary';
import RiskBadge from '../components/common/RiskBadge';
import ConfusionMatrixCard from '../components/evaluation/ConfusionMatrixCard';
import RiskScoreBreakdown from '../components/accounts/RiskScoreBreakdown';
import Header from '../components/layout/Header';
import Sidebar from '../components/layout/Sidebar';
import { ThemeProvider } from '../context/ThemeContext';

describe('NetraGraph UI Components', () => {
  it('renders RiskBadge for High, Medium, and Low bands', () => {
    const { rerender } = render(<RiskBadge band="High" score={88} />);
    expect(screen.getByText('High')).toBeInTheDocument();
    expect(screen.getByText('(88)')).toBeInTheDocument();

    rerender(<RiskBadge band="Medium" score={52} />);
    expect(screen.getByText('Medium')).toBeInTheDocument();

    rerender(<RiskBadge band="Low" score={10} />);
    expect(screen.getByText('Low')).toBeInTheDocument();
  });

  it('renders Header with synthetic-data banner, API status, and analysis trigger', () => {
    const onRunAnalysis = vi.fn();
    render(
      <Header
        health={{ status: 'ok', database: { readyState: 1, status: 'connected' } }}
        loadingHealth={false}
        onRefreshHealth={vi.fn()}
        datasets={[
          {
            _id: 'ds1',
            name: 'Sim #1',
            counts: { accounts: 800 },
            analysisStatus: 'NOT_RUN',
          },
        ]}
        selectedDatasetId="ds1"
        onSelectDataset={vi.fn()}
        onRunAnalysis={onRunAnalysis}
        runningAnalysis={false}
      />
    );

    expect(
      screen.getByText(/SIMULATION — SYNTHETIC DATA ONLY/i)
    ).toBeInTheDocument();
    expect(screen.getByText('API: OK')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Run Full Analysis/i }));
    expect(onRunAnalysis).toHaveBeenCalledWith('ds1');

    fireEvent.click(
      screen.getByRole('button', { name: /Dismiss synthetic data banner/i })
    );
    expect(
      screen.queryByText(/SIMULATION — SYNTHETIC DATA ONLY/i)
    ).not.toBeInTheDocument();
  });

  it('renders Sidebar with all 8 navigation modules', () => {
    render(
      <MemoryRouter>
        <Sidebar />
      </MemoryRouter>
    );

    const expectedLinks = [
      'Overview',
      'Network Graph',
      'Account Investigation',
      'Cluster Investigation',
      'Evaluation Metrics',
      'Review Queue',
      'Dataset Management',
      'About & Limitations',
    ];
    for (const label of expectedLinks) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });

  it('renders RiskScoreBreakdown with reason codes and legitimacy adjustments', () => {
    render(
      <RiskScoreBreakdown
        prediction={{
          riskScore: 72,
          riskBand: 'High',
          scoreBreakdown: {
            rawSignalPoints: 84,
            legitimacyAdjustment: -12,
            signals: { fastPassThrough: 30, fanInFanOut: 20 },
          },
          reasonCodes: [
            {
              code: 'R1',
              signal: 'FAST_PASS_THROUGH',
              description: 'Forwarded 92% within 0.8h.',
              points: 30,
            },
          ],
          legitimacyFactors: ['Moderate account history (220 days) (-12)'],
        }}
      />
    );

    expect(screen.getByText('72')).toBeInTheDocument();
    expect(screen.getByText('Fast Pass-Through')).toBeInTheDocument();
    expect(screen.getByText(/R1 • FAST_PASS_THROUGH/)).toBeInTheDocument();
    expect(
      screen.getByText(/Legitimate Behaviour Adjustments Applied/i)
    ).toBeInTheDocument();
  });

  it('cycles through color themes when clicking the Header theme toggle', () => {
    localStorage.clear();
    render(
      <ThemeProvider>
        <Header
          health={{ status: 'ok', database: { readyState: 1, status: 'connected' } }}
          loadingHealth={false}
          onRefreshHealth={vi.fn()}
          datasets={[]}
          selectedDatasetId=""
          onSelectDataset={vi.fn()}
          onRunAnalysis={vi.fn()}
          runningAnalysis={false}
        />
      </ThemeProvider>
    );

    const toggleBtn = screen.getByRole('button', {
      name: /Switch color theme/i,
    });
    expect(document.documentElement.dataset.theme).toBe('cosmic');
    expect(toggleBtn).toHaveTextContent('Cosmic Blue');

    fireEvent.click(toggleBtn);
    expect(document.documentElement.dataset.theme).toBe('emerald');
    expect(toggleBtn).toHaveTextContent('Emerald Cyber');

    fireEvent.click(toggleBtn);
    expect(document.documentElement.dataset.theme).toBe('violet');
    expect(toggleBtn).toHaveTextContent('Solar Violet');

    fireEvent.click(toggleBtn);
    expect(document.documentElement.dataset.theme).toBe('arctic');
    expect(toggleBtn).toHaveTextContent('Arctic Light');

    const backdropBtn = screen.getByRole('button', {
      name: /Switch background backdrop/i,
    });
    expect(document.documentElement.dataset.backdrop).toBe('globe');
    expect(backdropBtn).toHaveTextContent('Command Ops');

    fireEvent.click(backdropBtn);
    expect(document.documentElement.dataset.backdrop).toBe('glass');
    expect(backdropBtn).toHaveTextContent('Holo Glass');

    fireEvent.click(backdropBtn);
    expect(document.documentElement.dataset.backdrop).toBe('mesh');
    expect(backdropBtn).toHaveTextContent('Minimal Mesh');
  });

  it('renders ConfusionMatrixCard counts cleanly', () => {
    render(
      <ConfusionMatrixCard
        title="Proposed Matrix"
        subtitle="Threshold >= 40"
        matrix={{ tp: 45, fp: 0, fn: 1, tn: 754 }}
      />
    );

    expect(screen.getByText('45')).toBeInTheDocument();
    expect(screen.getByText('754')).toBeInTheDocument();
  });

  it('catches rendering errors gracefully in ErrorBoundary', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    function Boom() {
      throw new Error('Test widget failure');
    }

    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>
    );

    expect(screen.getByText('Module Render Error')).toBeInTheDocument();
    expect(screen.getByText('Test widget failure')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Retry Module/i })
    ).toBeInTheDocument();
    spy.mockRestore();
  });
});
