
import { db } from './db.js';

const sampleOrders = [
  ['Industrial Control Unit', 240, 'In Progress', '2027-01-12'],
  ['Smart Sensor Module', 1200, 'Pending', '2027-01-16'],
  ['Power Distribution Board', 85, 'Completed', '2027-01-08'],
  ['Lithium Battery Enclosure', 460, 'Pending', '2027-01-21']
];

try {
  const seedOrders = db.transaction(() => {
    const count = db.prepare(`
      SELECT COUNT(*) AS count
      FROM production_orders
    `).get().count;

    if (count > 0) {
      return 0;
    }

    const insert = db.prepare(`
      INSERT INTO production_orders (
        product_name,
        quantity,
        status,
        due_date
      )
      VALUES (?, ?, ?, ?)
    `);

    for (const order of sampleOrders) {
      insert.run(...order);
    }

    return sampleOrders.length;
  });

  const insertedCount = seedOrders();

  if (insertedCount > 0) {
    console.log(
      `Successfully seeded ${insertedCount} sample production orders.`
    );
  } else {
    console.log(
      'Seed skipped: production orders already exist.'
    );
  }
} catch (error) {
  console.error('Database seeding failed:', error);
  process.exitCode = 1;
} finally {
  if (db.open) {
    db.close();
  }
}
