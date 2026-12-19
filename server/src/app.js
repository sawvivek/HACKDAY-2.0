import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { connectDB, getDbStatus } from './config/db.js';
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

  const rawOrigins = process.env.CLIENT_URL || 'http://localhost:5173';
  const allowedOrigins = rawOrigins
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        const normalized = origin.replace(/\/+$/, '');
        if (allowedOrigins.includes('*') || allowedOrigins.includes(normalized)) {
          return callback(null, true);
        }
        return callback(new Error(`CORS blocked origin: ${origin}`));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));

  async function ensureDbSafe() {
    if (mongoose.connection.readyState !== 1 && process.env.MONGO_URI) {
      await connectDB(process.env.MONGO_URI);
    }
  }

  app.get('/', async (req, res) => {
    try {
      await ensureDbSafe();
    } catch {
      // Surface degraded status rather than failing index diagnostics
    }
    const db = getDbStatus();
    res.status(200).json({
      success: true,
      service: 'NetraGraph Backend API',
      status: db.readyState === 1 ? 'ok' : 'degraded',
      database: db.status,
      frontendUrl: allowedOrigins[0] || rawOrigins,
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

  function sanitizeDbError(err) {
    if (!err?.message) return 'Database connection failed.';
    return err.message.replace(/mongodb(\+srv)?:\/\/\S+/gi, '[REDACTED_URI]');
  }

  app.get('/api/health', async (req, res) => {
    let dbError = null;
    try {
      await ensureDbSafe();
    } catch (err) {
      dbError = sanitizeDbError(err);
    }
    const db = getDbStatus();
    if (!process.env.MONGO_URI && db.readyState !== 1 && !dbError) {
      dbError = 'MONGO_URI environment variable is missing.';
    }
    res.status(200).json({
      success: true,
      service: 'NetraGraph API',
      status: db.readyState === 1 ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development',
      database: {
        ...db,
        configured: Boolean(process.env.MONGO_URI) || db.readyState === 1,
        ...(dbError ? { reason: dbError } : {}),
      },
      disclaimer:
        'SIMULATION — SYNTHETIC DATA ONLY. A risk flag is not proof of wrongdoing.',
    });
  });

  app.use('/api', async (req, res, next) => {
    try {
      await ensureDbSafe();
      return next();
    } catch (err) {
      return next(err);
    }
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
