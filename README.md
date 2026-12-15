
# SuDu AI — Production Order Dashboard

A full-stack production order management dashboard built as a pre-task for the SuDu AI Full Stack Developer role.

Built with Vue 3, Pinia, Node.js, Express, and SQLite.

## Features

- View production orders with order ID, product name, quantity, status, and due date.
- Create production orders with client-side and server-side validation.
- Update order status through Pending → In Progress → Completed → Pending.
- Dashboard summary metrics showing database-wide total, pending, in-progress, and completed orders.
- Server-side pagination with Load More functionality.
- Consistent order sorting by due date.
- SQLite persistence using prepared statements.
- Database constraints and indexes for data integrity and query performance.
- API security using Helmet, restricted CORS, and JSON request-size limits.
- Centralized API error handling.
- Graceful backend shutdown.
- Responsive interface with accessible form controls and status information.
- Automated backend tests using Node.js test runner and Supertest.

## Tech stack and why I picked it

| Layer | Choice | Reason |
|---|---|---|
| Frontend | Vue 3 + Vite | Component-based SPA with a fast development and build workflow. |
| State management | Pinia | Lightweight, official Vue state management. |
| Backend | Node.js + Express | Modular REST API with straightforward middleware and routing. |
| Database | SQLite + better-sqlite3 | Zero-configuration local development and reliable persistent storage. |
| Security | Helmet, CORS, request-size limits | Provides a practical baseline for HTTP security and API access control. |
| Tests | node:test + Supertest | Built-in Node.js test runner with HTTP endpoint testing. |
| Coverage | c8 | Measures backend test coverage. |

## Architecture

```text
Browser (Vue 3 SPA)
  ├── App.vue
  ├── OrderForm.vue
  ├── OrdersTable.vue
  └── Pinia orders store
          |
          | HTTP / JSON
          v
Node.js + Express API
  ├── GET   /api/orders
  ├── POST  /api/orders
  ├── PATCH /api/orders/:id
  ├── GET   /api/health
  └── Validation and error handling
          |
          | Prepared SQL statements
          v
SQLite
  └── production_orders
```

The frontend never accesses SQLite directly. All reads and writes go through the REST API.

The API and persistence layers are separated so the database can be replaced without changing the frontend API contract.

## Database schema

The database is initialized automatically by `backend/src/db.js`.

```sql
CREATE TABLE IF NOT EXISTS production_orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_name TEXT NOT NULL
    CHECK (
      length(trim(product_name)) > 0
      AND length(product_name) <= 120
    ),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  status TEXT NOT NULL DEFAULT 'Pending'
    CHECK (
      status IN ('Pending', 'In Progress', 'Completed')
    ),
  due_date TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_orders_due_date_id
ON production_orders(due_date ASC, id DESC);

CREATE INDEX IF NOT EXISTS idx_orders_status
ON production_orders(status);
```

Database constraints provide an additional layer of data integrity beyond API validation.

SQLite is configured with WAL mode, foreign-key enforcement, and a busy timeout.

## Project structure

```text
sudu-production-dashboard/
├── backend/
│   ├── src/
│   │   ├── app.js
│   │   ├── db.js
│   │   ├── orders.js
│   │   ├── seed.js
│   │   └── server.js
│   ├── tests/
│   │   └── orders.test.js
│   ├── .env.example
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── OrderForm.vue
│   │   │   └── OrdersTable.vue
│   │   ├── stores/
│   │   │   └── orders.js
│   │   ├── App.vue
│   │   ├── main.js
│   │   └── style.css
│   ├── .env.example
│   └── package.json
│
└── README.md
```

## Requirements

- Node.js 20 or later.
- npm.
- Git.

## Running locally

### 1. Start the backend

```bash
cd backend
cp .env.example .env
npm install
npm run seed
npm run dev
```

The API runs at:

`http://localhost:4000`

The SQLite database is created automatically. Its location can be configured using `DB_PATH`.

Seeding is optional. Sample orders are inserted only when the database is empty.

### 2. Start the frontend

Open another terminal:

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open the Vite development URL:

`http://localhost:5173`

Configure `VITE_API_URL` in the frontend environment file if the API runs at a different address.

Configure `FRONTEND_ORIGIN` in the backend environment file to the frontend's exact origin before deployment.

### 3. Production build

From the frontend directory:

```bash
npm run build
```

The production build is generated in `frontend/dist`.

Deploy the frontend to a static hosting provider and the backend to a Node.js hosting provider with persistent storage for SQLite.

For production deployments, configure HTTPS, environment variables, database backups, and restricted CORS origins.

## API reference

### GET `/api/orders`

Returns production orders with server-side pagination and database-wide summary counts.

Query parameters:

| Parameter | Default | Maximum / behavior |
|---|---:|---|
| `limit` | 100 | Maximum 500 |
| `offset` | 0 | Non-negative offset |

Orders are sorted by due date, with ID used as a secondary sort key.

Example response:

```json
{
  "data": [
    {
      "id": 1,
      "product_name": "Industrial Control Unit",
      "quantity": 240,
      "status": "In Progress",
      "due_date": "2027-01-12",
      "created_at": "2026-12-15 10:00:00",
      "updated_at": "2026-12-15 10:00:00"
    }
  ],
  "pagination": {
    "limit": 100,
    "offset": 0,
    "total": 1
  },
  "summary": {
    "total": 1,
    "pending": 0,
    "inProgress": 1,
    "completed": 0
  }
}
```

The summary counts cover the entire database, not just the currently loaded page.

### POST `/api/orders`

Creates a production order.

Request body:

```json
{
  "productName": "Industrial Control Unit",
  "quantity": 240,
  "dueDate": "2027-01-12"
}
```

Returns `201 Created` when successful.

Validation rules:

- `productName`: required, 1–120 characters after trimming.
- `quantity`: required, positive safe integer.
- `dueDate`: required, valid calendar date in `YYYY-MM-DD` format.

New orders receive the default status `Pending`.

Invalid input returns `400 Bad Request` with validation details.

### PATCH `/api/orders/:id`

Updates an order's status.

Request body:

```json
{
  "status": "In Progress"
}
```

Allowed statuses:

- `Pending`
- `In Progress`
- `Completed`

The API validates the order ID and status.

Responses:

- `200 OK`: status updated.
- `400 Bad Request`: invalid ID or status.
- `404 Not Found`: order does not exist.

The `updated_at` timestamp is updated when the status changes.

### GET `/api/health`

Returns basic API health information.

Example:

```json
{
  "status": "ok"
}
```

## Testing

Run backend tests:

```bash
cd backend
npm test
```

Run backend coverage:

```bash
npm run test:coverage
```

Tests use Node.js's built-in test runner and Supertest with an isolated in-memory SQLite database.

The test suite covers:

1. Successful production order creation.
2. Invalid quantities and dates.
3. Missing product names and invalid field values.
4. Product name length validation.
5. Decimal and unsafe integer quantities.
6. Invalid calendar dates.
7. Successful status updates.
8. Invalid and missing status values.
9. Malformed and unsafe order IDs.
10. Non-existent order IDs.
11. Pagination behavior.
12. Database-wide summary counts.
13. Empty database summary behavior.

The in-memory database prevents tests from modifying the local development database.

## Scalability

This project uses a modular monolith architecture to keep local development and deployment simple while maintaining clear boundaries between the frontend, API, and database.

For larger workloads and concurrent users, the following improvements would be appropriate:

- **Database:** Move from SQLite to managed PostgreSQL.
- **Pagination:** Consider cursor-based pagination using `due_date` and `id` for large datasets.
- **Authentication:** Add JWT or session-based authentication and role-based access control.
- **Audit logging:** Record who changed an order's status and when.
- **Caching:** Cache summary metrics and invalidate them after mutations.
- **Horizontal scaling:** Run stateless API instances behind a load balancer.
- **Observability:** Add structured logging, request IDs, and centralized monitoring.
- **Events:** Introduce an outbox pattern for reliable production-order events.
- **Service extraction:** Extract order management into a separate service only when operational complexity justifies it.

These are future improvements, not claims about features already implemented.

## Assumptions and trade-offs

- An order contains a product name, quantity, due date, and status.
- New orders start with `Pending`.
- The application supports three statuses: `Pending`, `In Progress`, and `Completed`.
- The frontend controls the status transition cycle.
- The API accepts an explicit status value rather than calculating the next status.
- Dates represent calendar dates in `YYYY-MM-DD` format, not timestamps.
- Authentication is outside the current prototype scope.
- Seed data is illustrative and can be omitted.
- SQLite is selected for simple local setup; PostgreSQL would be more appropriate for a larger concurrent production workload.

## Business value

A shared production order dashboard gives manufacturing managers a consistent view of what needs to be produced, how much is required, and when it is due.

Replacing scattered spreadsheets and manual status updates with a structured workflow can reduce repetitive coordination and make production progress easier to monitor.

The project also provides a foundation for future automation, such as overdue-order reminders, priority recommendations, and operational insights, while keeping important decisions under human control.

## AI Usage Log

AI tools were used during development for project scoping, implementation guidance, and code review.

### Instance 1 — Project scoping and file structure

**Tool:** ChatGPT (GPT-4o), 2026-12-15

**Exact prompt:**

> I'm doing a pre-task for a Full Stack Developer role. Need to build a Production Order Dashboard — Vue 3 frontend, Node/Express backend, SQLite. Endpoints: GET/POST /api/orders, PATCH /api/orders/:id. Need validation, at least 2 backend tests, and a README. What's the minimum scope to hit everything in the brief without wasting time?

**What I did with it:** Used the suggested structure as a starting point. Kept database initialization separate from the Express application and implemented validation alongside the order routes.

### Instance 2 — Backend scaffold

**Tool:** ChatGPT (GPT-4o), 2026-12-15

**Exact prompt:**

> Scaffold the Express backend: db.js with better-sqlite3 creating a production_orders table (id, product_name, quantity, status, due_date, created_at, updated_at), routes for GET/POST/PATCH, and validation. Use prepared statements. No ORM.

**What I did with it:** Used the scaffold as a starting point, then added database constraints, explicit not-found handling, and timestamp updates.

### Instance 3 — Validation and status update logic

**Tool:** ChatGPT (GPT-4o), 2026-12-15

**Exact prompt:**

> For PATCH /api/orders/:id, the brief says "toggle between Pending and In Progress" but there are three statuses (Pending, In Progress, Completed). Should PATCH accept an arbitrary status from the body, or should the server compute the next status?

**What I did with it:** Chose explicit status updates in the API request body and kept the status transition logic in the frontend.

### Instance 4 — Review pass before submission

**Tool:** ChatGPT (GPT-4o), 2026-12-15

**Exact prompt:**

> Here's my README draft. Point out anything missing vs the pre-task brief — setup, tech choices, architecture diagram, scalability, assumptions, stakeholder paragraph, AI usage log with **exact** prompts.

**What I did with it:** Added the schema, setup instructions, scalability discussion, assumptions, business-value section, and AI Usage Log.

### Additional assistance — Code review and hardening

**Tool:** ChatGPT (GPT-6), 2026-12-15

**Purpose:** Reviewed the existing GitHub files and provided code improvements for API validation, pagination, database-wide summary counts, backend tests, server configuration, SQLite initialization, seeding, frontend form validation, table interactions, accessibility, and build configuration.

**What I did with it:** Reviewed the suggested changes and applied the relevant updates to the project. Final local verification remains part of the completion process.
