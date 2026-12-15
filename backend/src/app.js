import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { createOrderRouter } from './orders.js';

export function createApp(db) {
  const app = express();
  app.use(helmet());
  app.use(cors({ origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173' }));
  app.use(express.json({ limit: '32kb' }));
  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
  app.use('/api/orders', createOrderRouter(db, express));
  app.use((req, res) => res.status(404).json({ error: 'Route not found.' }));
  app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({ error: 'Internal server error.' });
  });
  return app;
}
