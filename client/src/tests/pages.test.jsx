import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import About from '../pages/About';
import Dashboard from '../pages/Dashboard';
import DatasetManagement from '../pages/DatasetManagement';
import ReviewQueue from '../pages/ReviewQueue';
import * as api from '../services/api';

vi.mock('recharts', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    ResponsiveContainer: ({ children }) => (
      <div style={{ width: 600, height: 300 }}>{children}</div>
    ),
  };
});

vi.mock('../services/api', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    getDashboardSummary: vi.fn(),
    getPredictions: vi.fn(),
    deleteDataset: vi.fn(),
    appendDatasetData: vi.fn(),
    getDatasetById: vi.fn(),
  };
});

describe('NetraGraph Pages & Error States', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('Dashboard renders KPI values from backend API and displays API errors clearly', async () => {
    api.getDashboardSummary.mockResolvedValueOnce({
      data: {
        dataset: {
          _id: 'ds1',
          name: 'Sim Run',
          seed: 'seed-1',
          analysisStatus: 'COMPLETED',
          simulationDays: 30,
        },
        kpis: {
          totalAccounts: 800,
          totalTransactions: 10000,
          banksInvolved: 5,
          accountsFlagged: 45,
          highRiskAccounts: 23,
          mediumRiskAccounts: 22,
          lowRiskAccounts: 755,
          suspiciousClusters: 7,
          precision: 1,
          recall: 0.9783,
          f1Score: 0.989,
          falsePositives: 0,
          ringRecall: 1,
        },
        riskDistribution: [
          { band: 'High', count: 23 },
          { band: 'Medium', count: 22 },
          { band: 'Low', count: 755 },
        ],
        transactionsByBank: [],
        accountTypeDistribution: [],
        dailyTimeline: [],
        baselineComparison: [],
      },
    });

    const { rerender } = render(
      <MemoryRouter>
        <Dashboard
          healthError={null}
          datasets={[{ _id: 'ds1', name: 'Sim Run', counts: { accounts: 800 } }]}
          selectedDatasetId="ds1"
          onRunAnalysis={vi.fn()}
          runningAnalysis={false}
          analysisVersion={0}
        />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('800')).toBeInTheDocument();
    });
    expect(screen.getByText('10,000')).toBeInTheDocument();
    expect(screen.getByText('45')).toBeInTheDocument();
    expect(screen.getByText('98.9%')).toBeInTheDocument();

    api.getDashboardSummary.mockRejectedValueOnce(
      new Error('Backend connection failed')
    );

    rerender(
      <MemoryRouter>
        <Dashboard
          healthError={null}
          datasets={[{ _id: 'ds1', name: 'Sim Run', counts: { accounts: 800 } }]}
          selectedDatasetId="ds1"
          onRunAnalysis={vi.fn()}
          runningAnalysis={false}
          analysisVersion={1}
        />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Backend connection failed/i)).toBeInTheDocument();
    });
  });

  it('ReviewQueue renders flagged-for-review rows without accusing accounts of crime', async () => {
    api.getPredictions.mockResolvedValueOnce({
      total: 1,
      totalPages: 1,
      data: [
        {
          accountId: 'ACC00082',
          bank: 'Bank Beta',
          accountType: 'Individual',
          riskScore: 85,
          riskBand: 'High',
          flaggedForReview: true,
          detectedPatterns: ['FAN_IN_FAN_OUT'],
          reasonCodes: [{ code: 'R1' }, { code: 'R2' }],
          supportingTransactionIds: ['TXN000001', 'TXN000002'],
        },
      ],
    });

    render(
      <MemoryRouter>
        <ReviewQueue selectedDatasetId="ds1" analysisVersion={0} />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('ACC00082')).toBeInTheDocument();
    });
    expect(screen.getByText('Flagged for review')).toBeInTheDocument();
    expect(screen.getByText('R1, R2')).toBeInTheDocument();
  });

  it('DatasetManagement requires confirmation before deleting a dataset', async () => {
    api.deleteDataset.mockResolvedValueOnce({ message: 'Deleted' });

    render(
      <MemoryRouter>
        <DatasetManagement
          datasets={[
            {
              _id: 'ds1',
              name: 'Sim #1',
              seed: 'seed-1',
              analysisStatus: 'COMPLETED',
              counts: {
                accounts: 800,
                transactions: 10000,
                suspiciousNetworks: 7,
                suspiciousAccounts: 46,
                legitimateHubs: 10,
              },
            },
          ]}
          loadingDatasets={false}
          selectedDatasetId="ds1"
          onSelectDataset={vi.fn()}
          onRefreshDatasets={vi.fn()}
          onAnalysisCompleted={vi.fn()}
        />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /Delete/i }));
    expect(api.deleteDataset).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Confirm/i }));
    await waitFor(() => {
      expect(api.deleteDataset).toHaveBeenCalledWith('ds1');
    });
  });

  it('DatasetManagement appends accounts and transactions onto the same selected dataset', async () => {
    api.appendDatasetData.mockResolvedValueOnce({
      message: 'Added 50 account(s) and 500 transaction(s) to "Sim #1".',
      data: { _id: 'ds1', counts: { accounts: 850, transactions: 10500 } },
    });
    api.getDatasetById.mockResolvedValueOnce({
      data: {
        _id: 'ds1',
        name: 'Sim #1',
        sampleAccounts: [],
        sampleTransactions: [],
      },
    });
    const onRefreshDatasets = vi.fn().mockResolvedValue();
    const onAnalysisCompleted = vi.fn();

    render(
      <MemoryRouter>
        <DatasetManagement
          datasets={[
            {
              _id: 'ds1',
              name: 'Sim #1',
              seed: 'seed-1',
              analysisStatus: 'COMPLETED',
              counts: {
                accounts: 800,
                transactions: 10000,
                suspiciousNetworks: 7,
                suspiciousAccounts: 46,
                legitimateHubs: 10,
              },
            },
          ]}
          loadingDatasets={false}
          selectedDatasetId="ds1"
          onSelectDataset={vi.fn()}
          onRefreshDatasets={onRefreshDatasets}
          onAnalysisCompleted={onAnalysisCompleted}
        />
      </MemoryRouter>
    );

    fireEvent.click(
      screen.getByRole('button', { name: /Append & Re-run Analysis/i })
    );

    await waitFor(() => {
      expect(api.appendDatasetData).toHaveBeenCalledWith(
        'ds1',
        expect.objectContaining({
          addAccounts: 50,
          addTransactions: 500,
          autoAnalyze: true,
        })
      );
    });
    expect(onRefreshDatasets).toHaveBeenCalled();
    expect(onAnalysisCompleted).toHaveBeenCalled();
  });

  it('About page displays synthetic-data disclaimer and human review notice', () => {
    render(<About />);
    expect(
      screen.getByText(/SIMULATION — SYNTHETIC DATA ONLY/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/A risk flag is not proof of wrongdoing/i)
    ).toBeInTheDocument();
  });
});
