
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { createOrderRouter } from './orders.js';

export function createApp(db) {
  const app = express();

  // Security headers
  app.use(helmet());

  // CORS configuration
  const allowedOrigins = (
    process.env.FRONTEND_ORIGIN || 'http://localhost:5173'
  )
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean);

  app.use(cors({
    origin(origin, callback) {
      // Allow requests without an Origin header (e.g. server-to-server)
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error('Origin not allowed by CORS.'));
    },
    methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    optionsSuccessStatus: 204
  }));

  // Parse JSON request bodies with a size limit
  app.use(express.json({
    limit: '32kb',
    strict: true
  }));

  // Health check endpoint
  app.get('/api/health', (req, res) => {
    res.status(200).json({
      status: 'ok',
      timestamp: new Date().toISOString()
    });
  });

  // Production orders API
  app.use('/api/orders', createOrderRouter(db, express));

  // Handle unknown routes
  app.use((req, res) => {
    res.status(404).json({
      error: 'Route not found.'
    });
  });

  // Centralized error handler
  app.use((err, req, res, next) => {
    if (res.headersSent) {
      return next(err);
    }

    // Malformed JSON
    if (
      err instanceof SyntaxError &&
      err.status === 400 &&
      'body' in err
    ) {
      return res.status(400).json({
        error: 'Invalid JSON request body.'
      });
    }

    // Request body too large
    if (err.type === 'entity.too.large') {
      return res.status(413).json({
        error: 'Request body is too large. Maximum size is 32kb.'
      });
    }

    // CORS rejection
    if (err.message === 'Origin not allowed by CORS.') {
      return res.status(403).json({
        error: 'Origin not allowed.'
      });
    }

    // Log unexpected server errors
    console.error('API Error:', err);

    return res.status(500).json({
      error: 'Internal server error.'
    });
  });

  return app;
}
