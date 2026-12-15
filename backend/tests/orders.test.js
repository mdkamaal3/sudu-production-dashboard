import test from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import request from 'supertest';
import { createApp } from '../src/app.js';

function setup() {
  const db = new Database(':memory:');
  db.exec(`CREATE TABLE production_orders (id INTEGER PRIMARY KEY AUTOINCREMENT, product_name TEXT NOT NULL, quantity INTEGER NOT NULL CHECK(quantity > 0), status TEXT NOT NULL DEFAULT 'Pending', due_date TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP)`);
  return { db, app: createApp(db) };
}

test('creates a production order and returns it', async () => {
  const { db, app } = setup();
  const response = await request(app).post('/api/orders').send({ productName: 'Widget A', quantity: 25, dueDate: '2027-01-15' });
  assert.equal(response.status, 201);
  assert.equal(response.body.data.product_name, 'Widget A');
  assert.equal(response.body.data.status, 'Pending');
  db.close();
});

test('rejects invalid quantity and invalid due date', async () => {
  const { db, app } = setup();
  const response = await request(app).post('/api/orders').send({ productName: 'Widget B', quantity: 0, dueDate: 'not-a-date' });
  assert.equal(response.status, 400);
  assert.ok(response.body.details.quantity);
  assert.ok(response.body.details.dueDate);
  db.close();
});

test('updates an existing order status', async () => {
  const { db, app } = setup();
  const created = await request(app).post('/api/orders').send({ productName: 'Widget C', quantity: 3, dueDate: '2027-02-01' });
  const updated = await request(app).patch(`/api/orders/${created.body.data.id}`).send({ status: 'In Progress' });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.data.status, 'In Progress');
  db.close();
});
