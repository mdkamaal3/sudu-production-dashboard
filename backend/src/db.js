import Database from 'better-sqlite3';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const here = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.DB_PATH || path.resolve(here, '../data/orders.sqlite');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS production_orders (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    product_name TEXT    NOT NULL CHECK (length(product_name) > 0 AND length(product_name) <= 120),
    quantity     INTEGER NOT NULL CHECK (quantity > 0),
    status       TEXT    NOT NULL DEFAULT 'Pending'
                         CHECK (status IN ('Pending', 'In Progress', 'Completed')),
    due_date     TEXT    NOT NULL,
    created_at   TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at   TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_orders_due_date ON production_orders(due_date);
  CREATE INDEX IF NOT EXISTS idx_orders_status   ON production_orders(status);
`);
