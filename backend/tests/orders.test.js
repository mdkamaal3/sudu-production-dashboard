
import test from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import request from 'supertest';
import { createApp } from '../src/app.js';

function setup(t) {
  const db = new Database(':memory:');

  db.exec(`
    CREATE TABLE production_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_name TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK(quantity > 0),
      status TEXT NOT NULL DEFAULT 'Pending',
      due_date TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  t.after(() => {
    db.close();
  });

  return {
    db,
    app: createApp(db)
  };
}

async function createOrder(app, order = {}) {
  return request(app)
    .post('/api/orders')
    .send({
      productName: 'Test Product',
      quantity: 10,
      dueDate: '2027-01-15',
      ...order
    });
}

// CREATE ORDER TESTS

test('creates a production order and returns it', async t => {
  const { app } = setup(t);

  const response = await createOrder(app, {
    productName: 'Widget A',
    quantity: 25
  });

  assert.equal(response.status, 201);
  assert.equal(response.body.data.product_name, 'Widget A');
  assert.equal(response.body.data.quantity, 25);
  assert.equal(response.body.data.status, 'Pending');
});

test('rejects invalid quantity and invalid due date', async t => {
  const { app } = setup(t);

  const response = await createOrder(app, {
    productName: 'Widget B',
    quantity: 0,
    dueDate: 'not-a-date'
  });

  assert.equal(response.status, 400);
  assert.ok(response.body.details.quantity);
  assert.ok(response.body.details.dueDate);
});

test('rejects missing product name', async t => {
  const { app } = setup(t);

  const response = await createOrder(app, {
    productName: '   '
  });

  assert.equal(response.status, 400);
  assert.ok(response.body.details.productName);
});

test('rejects product names longer than 120 characters', async t => {
  const { app } = setup(t);

  const response = await createOrder(app, {
    productName: 'A'.repeat(121)
  });

  assert.equal(response.status, 400);
  assert.ok(response.body.details.productName);
});

test('rejects decimal and unsafe quantities', async t => {
  const { app } = setup(t);

  const decimalResponse = await createOrder(app, {
    quantity: 2.5
  });

  assert.equal(decimalResponse.status, 400);
  assert.ok(decimalResponse.body.details.quantity);

  const unsafeResponse = await createOrder(app, {
    quantity: Number.MAX_SAFE_INTEGER + 1
  });

  assert.equal(unsafeResponse.status, 400);
  assert.ok(unsafeResponse.body.details.quantity);
});

test('rejects impossible calendar dates', async t => {
  const { app } = setup(t);

  const response = await createOrder(app, {
    dueDate: '2027-02-30'
  });

  assert.equal(response.status, 400);
  assert.ok(response.body.details.dueDate);
});

// UPDATE STATUS TESTS

test('updates an existing order status', async t => {
  const { app } = setup(t);

  const created = await createOrder(app, {
    productName: 'Widget C'
  });

  const updated = await request(app)
    .patch(`/api/orders/${created.body.data.id}`)
    .send({
      status: 'In Progress'
    });

  assert.equal(updated.status, 200);
  assert.equal(updated.body.data.status, 'In Progress');
});

test('rejects an invalid order status', async t => {
  const { app } = setup(t);

  const created = await createOrder(app);

  const response = await request(app)
    .patch(`/api/orders/${created.body.data.id}`)
    .send({
      status: 'Cancelled'
    });

  assert.equal(response.status, 400);
  assert.ok(response.body.error);
});

test('rejects missing order status', async t => {
  const { app } = setup(t);

  const created = await createOrder(app);

  const response = await request(app)
    .patch(`/api/orders/${created.body.data.id}`)
    .send({});

  assert.equal(response.status, 400);
});

test('rejects malformed order IDs', async t => {
  const { app } = setup(t);

  const invalidIds = [
    '0',
    '01',
    '-1',
    '1.5',
    'abc',
    '999999999999999999999999'
  ];

  for (const id of invalidIds) {
    const response = await request(app)
      .patch(`/api/orders/${id}`)
      .send({
        status: 'Completed'
      });

    assert.equal(
      response.status,
      400,
      `Expected invalid ID "${id}" to return 400`
    );
  }
});

test('returns 404 when updating a non-existent order', async t => {
  const { app } = setup(t);

  const response = await request(app)
    .patch('/api/orders/999')
    .send({
      status: 'Completed'
    });

  assert.equal(response.status, 404);
  assert.ok(response.body.error);
});

// PAGINATION TESTS

test('returns paginated production orders', async t => {
  const { app } = setup(t);

  await createOrder(app, {
    productName: 'Widget 1',
    dueDate: '2027-01-10'
  });

  await createOrder(app, {
    productName: 'Widget 2',
    dueDate: '2027-01-15'
  });

  await createOrder(app, {
    productName: 'Widget 3',
    dueDate: '2027-01-20'
  });

  const response = await request(app)
    .get('/api/orders?limit=2&offset=0');

  assert.equal(response.status, 200);
  assert.equal(response.body.data.length, 2);
  assert.equal(response.body.pagination.limit, 2);
  assert.equal(response.body.pagination.offset, 0);
  assert.equal(response.body.pagination.total, 3);
});

test('returns the next page using offset', async t => {
  const { app } = setup(t);

  await createOrder(app, {
    productName: 'Widget 1',
    dueDate: '2027-01-10'
  });

  await createOrder(app, {
    productName: 'Widget 2',
    dueDate: '2027-01-15'
  });

  await createOrder(app, {
    productName: 'Widget 3',
    dueDate: '2027-01-20'
  });

  const response = await request(app)
    .get('/api/orders?limit=2&offset=2');

  assert.equal(response.status, 200);
  assert.equal(response.body.data.length, 1);
  assert.equal(response.body.pagination.offset, 2);
  assert.equal(response.body.pagination.total, 3);
});

// DATABASE SUMMARY TESTS

test('returns accurate database-wide status summary', async t => {
  const { app } = setup(t);

  const first = await createOrder(app, {
    productName: 'Pending Product'
  });

  const second = await createOrder(app, {
    productName: 'In Progress Product'
  });

  const third = await createOrder(app, {
    productName: 'Completed Product'
  });

  await request(app)
    .patch(`/api/orders/${second.body.data.id}`)
    .send({
      status: 'In Progress'
    });

  await request(app)
    .patch(`/api/orders/${third.body.data.id}`)
    .send({
      status: 'Completed'
    });

  const response = await request(app)
    .get('/api/orders?limit=1&offset=0');

  assert.equal(response.status, 200);
  assert.equal(response.body.data.length, 1);

  assert.deepEqual(response.body.summary, {
    total: 3,
    pending: 1,
    inProgress: 1,
    completed: 1
  });

  assert.equal(response.body.pagination.total, 3);
});

test('returns zero counts when there are no orders', async t => {
  const { app } = setup(t);

  const response = await request(app)
    .get('/api/orders');

  assert.equal(response.status, 200);
  assert.deepEqual(response.body.data, []);

  assert.deepEqual(response.body.summary, {
    total: 0,
    pending: 0,
    inProgress: 0,
    completed: 0
  });
});
