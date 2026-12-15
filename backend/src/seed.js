import { db } from './db.js';
const count = db.prepare('SELECT COUNT(*) AS count FROM production_orders').get().count;
if (count === 0) {
  const insert = db.prepare('INSERT INTO production_orders (product_name, quantity, status, due_date) VALUES (?, ?, ?, ?)');
  const rows = [
    ['Industrial Control Unit', 240, 'In Progress', '2027-01-12'],
    ['Smart Sensor Module', 1200, 'Pending', '2027-01-16'],
    ['Power Distribution Board', 85, 'Completed', '2027-01-08'],
    ['Lithium Battery Enclosure', 460, 'Pending', '2027-01-21']
  ];
  const seed = db.transaction(items => items.forEach(row => insert.run(...row)));
  seed(rows);
  console.log(`Seeded ${rows.length} sample production orders.`);
} else console.log('Seed skipped: production orders already exist.');
db.close();
