
import 'dotenv/config';
import { db } from './db.js';
import { createApp } from './app.js';

const port = Number(process.env.PORT || 4000);
const host = process.env.HOST || '0.0.0.0';

let server;
let isShuttingDown = false;

function closeDatabase() {
  try {
    if (db && db.open) {
      db.close();
      console.log('Database connection closed.');
    }
  } catch (error) {
    console.error('Error closing database:', error);
  }
}

function shutdown(signal) {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;
  console.log(`${signal} received. Shutting down gracefully...`);

  if (!server) {
    closeDatabase();
    process.exit(0);
  }

  server.close(error => {
    if (error) {
      console.error('Error closing HTTP server:', error);
      closeDatabase();
      process.exit(1);
    }

    closeDatabase();
    console.log('Server shut down successfully.');
    process.exit(0);
  });

  // Force shutdown if graceful shutdown takes too long
  const forceShutdown = setTimeout(() => {
    console.error('Graceful shutdown timed out. Forcing exit.');
    closeDatabase();
    process.exit(1);
  }, 10000);

  forceShutdown.unref();
}

function startServer() {
  try {
    const app = createApp(db);

    server = app.listen(port, host, () => {
      console.log(
        `SuDu Production Orders API listening on http://${host}:${port}`
      );
    });

    server.on('error', error => {
      console.error('Server startup/runtime error:', error);
      closeDatabase();
      process.exit(1);
    });
  } catch (error) {
    console.error('Failed to start API server:', error);
    closeDatabase();
    process.exit(1);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer();
