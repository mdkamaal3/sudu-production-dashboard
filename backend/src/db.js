
import Database from 'better-sqlite3';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const here = path.dirname(fileURLToPath(import.meta.url));

const configuredPath = process.env.DB_PATH?.trim();

const dbPath = configuredPath
  ? path.resolve(configuredPath)
  : path.resolve(here, '../data/orders.sqlite');

// Ensure the database directory exists
fs.mkdirSync(path.dirname(dbPath), {
  recursive: true
});

// Open database with a busy timeout
export const db = new Database(dbPath, {
  timeout: 5000
});

try {
  // SQLite configuration
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  db.pragma('synchronous = NORMAL');

  // Initialize database schema and indexes
  db.exec(`
    CREATE TABLE IF NOT EXISTS production_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,

      product_name TEXT NOT NULL
        CHECK (
          length(trim(product_name)) > 0
          AND length(product_name) <= 120
        ),

      quantity INTEGER NOT NULL
        CHECK (quantity > 0),

      status TEXT NOT NULL DEFAULT 'Pending'
        CHECK (
          status IN (
            'Pending',
            'In Progress',
            'Completed'
          )
        ),

      due_date TEXT NOT NULL,

      created_at TEXT NOT NULL
        DEFAULT (datetime('now')),

      updated_at TEXT NOT NULL
        DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_orders_due_date_id
      ON production_orders(due_date ASC, id DESC);

    CREATE INDEX IF NOT EXISTS idx_orders_status
      ON production_orders(status);
  `);

  console.log('SQLite database initialized successfully.');
} catch (error) {
  console.error('Database initialization failed:', error);

  if (db.open) {
    db.close();
  }

  throw error;
}
