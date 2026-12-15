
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

  if (!Number.isSafeInteger(quantity) || quantity <= 0) {
    errors.quantity =
      'Quantity must be a positive whole number.';
  }

  const parsedDate = new Date(`${dueDate}T00:00:00.000Z`);

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(dueDate) ||
    Number.isNaN(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== dueDate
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

  // GET all orders with pagination and database summary
  router.get('/', (req, res) => {
    const parsedLimit = Number(req.query.limit);
    const parsedOffset = Number(req.query.offset);

    const limit = Math.min(
      Math.max(
        Number.isInteger(parsedLimit) && parsedLimit > 0
          ? parsedLimit
          : 100,
        1
      ),
      500
    );

    const offset =
      Number.isSafeInteger(parsedOffset) && parsedOffset >= 0
        ? parsedOffset
        : 0;

    const rows = db.prepare(`
      SELECT *
      FROM production_orders
      ORDER BY due_date ASC, id DESC
      LIMIT ? OFFSET ?
    `).all(limit, offset);

    const summary = db.prepare(`
      SELECT
        COUNT(*) AS total,
        COUNT(CASE WHEN status = 'Pending' THEN 1 END) AS pending,
        COUNT(CASE WHEN status = 'In Progress' THEN 1 END) AS inProgress,
        COUNT(CASE WHEN status = 'Completed' THEN 1 END) AS completed
      FROM production_orders
    `).get();

    res.json({
      data: rows,
      pagination: {
        limit,
        offset,
        total: summary.total
      },
      summary
    });
  });

  // CREATE a new production order
  router.post('/', (req, res) => {
    const { errors, value } = validateNewOrder(req.body);

    if (Object.keys(errors).length > 0) {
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

    return res.status(201).json({
      data: order
    });
  });

  // UPDATE an order's status
  router.patch('/:id', (req, res) => {
    const rawId = req.params.id;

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

    if (result.changes === 0) {
      return res.status(404).json({
        error: 'Production order not found.'
      });
    }

    const updatedOrder = db.prepare(`
      SELECT *
      FROM production_orders
      WHERE id = ?
    `).get(id);

    return res.json({
      data: updatedOrder
    });
  });

  return router;
}
