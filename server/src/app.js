import express from 'express';
import cors from 'cors';
import { getDbStatus } from './config/db.js';
import datasetRoutes from './routes/dataset.routes.js';
import accountRoutes from './routes/account.routes.js';
import transactionRoutes from './routes/transaction.routes.js';
import analysisRoutes from './routes/analysis.routes.js';
import evaluationRoutes from './routes/evaluation.routes.js';
import exportRoutes from './routes/export.routes.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });

  const allowedOrigin = process.env.CLIENT_URL || 'http://localhost:5173';
  app.use(
    cors({
      origin: allowedOrigin,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));

  app.get('/', (req, res) => {
    const db = getDbStatus();
    res.status(200).json({
      success: true,
      service: 'NetraGraph Backend API',
      status: db.readyState === 1 ? 'ok' : 'degraded',
      database: db.status,
      frontendUrl: allowedOrigin,
      endpoints: {
        health: '/api/health',
        datasets: '/api/datasets',
        analysisSummary: '/api/analysis/summary',
        networkGraph: '/api/analysis/network',
        predictions: '/api/analysis/predictions',
        clusters: '/api/analysis/clusters',
        evaluation: '/api/evaluation/metrics',
      },
    });
  });

  app.get('/api/health', (req, res) => {
    const db = getDbStatus();
    res.status(200).json({
      success: true,
      service: 'NetraGraph API',
      status: db.readyState === 1 ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development',
      database: db,
      disclaimer:
        'SIMULATION — SYNTHETIC DATA ONLY. A risk flag is not proof of wrongdoing.',
    });
  });

  app.use('/api/datasets', datasetRoutes);
  app.use('/api/accounts', accountRoutes);
  app.use('/api/transactions', transactionRoutes);
  app.use('/api/analysis', analysisRoutes);
  app.use('/api/evaluation', evaluationRoutes);
  app.use('/api/export', exportRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();
export default app;
