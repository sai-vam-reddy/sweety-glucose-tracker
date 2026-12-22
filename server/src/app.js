import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { errorHandler, HttpError } from './errors.js';
import { requireAuth } from './auth.js';
import authRoutes from './routes/auth.js';
import readingRoutes from './routes/readings.js';
import reportRoutes from './routes/reports.js';

export function createApp() {
  const app = express();
  app.use(cors({ origin: config.clientOrigin }));
  app.use(express.json({ limit: '10kb' }));

  app.get('/health', (req, res) => res.json({ ok: true }));
  app.use('/auth', authRoutes);
  app.use('/readings', requireAuth, readingRoutes);
  app.use('/reports', requireAuth, reportRoutes);

  app.use((req, res, next) => next(new HttpError(404, 'Not found.')));
  app.use(errorHandler);
  return app;
}
