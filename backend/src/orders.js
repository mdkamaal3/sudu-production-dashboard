const STATUSES = ['Pending', 'In Progress', 'Completed'];

export function validateNewOrder(body = {}) {
  const errors = {};

  const productName =
    typeof body.productName === 'string'
      ? body.productName.trim()
      : '';

  const quantity = Number(body.quantity);

  const dueDate =
    typeof body.dueDate === 'string'
      ? body.dueDate
      : '';

  if (!productName || productName.length > 120) {
    errors.productName =
      'Product name is required (maximum 120 characters).';
  }

  if (!Number.isInteger(quantity) || quantity <= 0) {
    errors.quantity =
      'Quantity must be a positive whole number.';
  }

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(dueDate) ||
    Number.isNaN(Date.parse(`${dueDate}T00:00:00Z`)) ||
    new Date(`${dueDate}T00:00:00Z`)
      .toISOString()
      .slice(0, 10) !== dueDate
  ) {
    errors.dueDate =
      'Due date must be a valid date in YYYY-MM-DD format.';
  }

  return {
    errors,
    value: {
      productName,
      quantity,
      dueDate
    }
  };
}

export function createOrderRouter(db, express) {
  const router = express.Router();

  router.get('/', (req, res) => {
    const limit = Math.min(
      Math.max(Number.parseInt(req.query.limit, 10) || 100, 1),
      500
    );

    const offset = Math.max(
      Number.parseInt(req.query.offset, 10) || 0,
      0
    );

    const rows = db.prepare(`
      SELECT *
      FROM production_orders
      ORDER BY due_date ASC, id DESC
      LIMIT ? OFFSET ?
    `).all(limit, offset);

    const total = db.prepare(`
      SELECT COUNT(*) AS count
      FROM production_orders
    `).get().count;

    res.json({
      data: rows,
      pagination: {
        limit,
        offset,
        total
      }
    });
  });

  router.post('/', (req, res) => {
    const { errors, value } = validateNewOrder(req.body);

    if (Object.keys(errors).length) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors
      });
    }

    const result = db.prepare(`
      INSERT INTO production_orders
      (product_name, quantity, due_date)
      VALUES (?, ?, ?)
    `).run(
      value.productName,
      value.quantity,
      value.dueDate
    );

    const order = db.prepare(`
      SELECT *
      FROM production_orders
      WHERE id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json({
      data: order
    });
  });

  router.patch('/:id', (req, res) => {
    const rawId = req.params.id;

    // Strictly validate order ID format
    if (!/^[1-9]\d*$/.test(rawId)) {
      return res.status(400).json({
        error: 'A valid order ID is required.'
      });
    }

    const id = Number(rawId);

    if (!Number.isSafeInteger(id)) {
      return res.status(400).json({
        error: 'A valid order ID is required.'
      });
    }

    const { status } = req.body || {};

    // Validate production order status
    if (!STATUSES.includes(status)) {
      return res.status(400).json({
        error: `Status must be one of: ${STATUSES.join(', ')}.`
      });
    }

    const result = db.prepare(`
      UPDATE production_orders
      SET status = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(status, id);

    if (!result.changes) {
      return res.status(404).json({
        error: 'Production order not found.'
      });
    }

    const updatedOrder = db.prepare(`
      SELECT *
      FROM production_orders
      WHERE id = ?
    `).get(id);

    res.json({
      data: updatedOrder
    });
  });

  return router;
}
