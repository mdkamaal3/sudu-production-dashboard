# SuDu AI — Production Order Dashboard

Full-stack prototype for viewing, creating, and updating manufacturing production orders. Built as a pre-task for the SuDu AI Full Stack Developer role with Vue 3, Pinia, Node.js/Express, and SQLite.

## Features

- Production order table with Order ID, product name, quantity, status, and due date.
- Create orders from a form on the same page — client-side required fields, server-side validation.
- Move order status through **Pending → In Progress → Completed → Pending**.
- Summary metrics for total, pending, in-progress, and completed orders.
- SQLite persistence with parameterised queries and API-level error handling.
- Responsive layout, keyboard-operable controls, labelled inputs, and accessible status text.
- Backend automated tests covering creation, validation failures, and status updates.

## Tech stack and why I picked it

| Layer | Choice | Reason |
|---|---|---|
| Frontend | Vue 3 + Vite | Component-based SPA with a fast dev/build loop. Vue 3 Composition API keeps order state logic readable. |
| State | Pinia | Official lightweight Vue store; one store for orders is enough at this size. |
| Backend | Node.js + Express | Matches the role's stack; small, modular REST API with straightforward middleware. |
| Database | SQLite + better-sqlite3 | Zero-config for local dev — reviewer can run the app without installing a database server. Prepared statements and transactions available. Easy to swap for Postgres later. |
| Security baseline | Helmet, restricted CORS, JSON size cap, parameterised SQL | Cheap hardening: HTTP headers, narrow CORS origin, and no string-concatenated queries. |
| Tests | node:test + Supertest | Built into Node 20 — no extra framework. Supertest drives the real HTTP route. |

## Architecture

```
Browser (Vue 3 SPA)
  ├── App.vue / OrderForm / OrdersTable
  └── Pinia orders store
        │
        │  HTTP / JSON
        ▼
Node.js + Express API
  ├── GET    /api/orders
  ├── POST   /api/orders
  ├── PATCH  /api/orders/:id
  └── validation + error handling
        │
        │  prepared SQL statements
        ▼
SQLite (production_orders table)
```

Frontend never touches SQLite directly. All reads and writes go through the REST API. The API and persistence layer are separated so storage can be replaced without changing the dashboard contract.

## Database schema

Created on first run by `backend/src/db.js`:

```sql
CREATE TABLE IF NOT EXISTS production_orders (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  product_name TEXT    NOT NULL CHECK (length(product_name) > 0 AND length(product_name) <= 120),
  quantity     INTEGER NOT NULL CHECK (quantity > 0),
  status       TEXT    NOT NULL DEFAULT 'Pending'
                       CHECK (status IN ('Pending', 'In Progress', 'Completed')),
  due_date     TEXT    NOT NULL, -- ISO 'YYYY-MM-DD'
  created_at   TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_orders_due_date ON production_orders(due_date);
CREATE INDEX IF NOT EXISTS idx_orders_status   ON production_orders(status);
```

CHECK constraints are the last line of defence — the API validates before insert too, but the DB rejects bad rows if a second writer is added later.

## Project structure

```
sudu-production-dashboard/
├── backend/
│   ├── src/             # app.js, db.js, orders.js, seed.js, server.js
│   ├── tests/           # orders.test.js
│   └── .env.example
├── frontend/
│   ├── src/components/  # OrderForm, OrdersTable
│   ├── src/stores/      # Pinia store
│   └── .env.example
└── README.md
```

## Running locally

Node.js 20 LTS or later required (uses `node:test`).

**Terminal 1 — backend**

```bash
cd backend
cp .env.example .env
npm install
npm run seed   # optional: adds sample orders
npm run dev
```

API runs at `http://localhost:4000`. SQLite file is created automatically at `backend/data/orders.sqlite` on first boot.

**Terminal 2 — frontend**

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open the Vite URL (usually `http://localhost:5173`). Set `VITE_API_URL` in `frontend/.env` if the API runs elsewhere. Set `FRONTEND_ORIGIN` in `backend/.env` to the exact deployed frontend origin before deployment.

**Production build**

```bash
cd frontend && npm run build
```

Output goes to `frontend/dist`. Deploy that to a static host, backend to a Node host with persistent disk for SQLite. For production, configure HTTPS, secrets, DB backups, and strict CORS.

## API reference

### `GET /api/orders`

Returns orders sorted by due date. Supports `limit` (default 100, max 500) and `offset` (default 0).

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
  "pagination": { "limit": 100, "offset": 0, "total": 1 }
}
```

### `POST /api/orders`

```json
{ "productName": "Industrial Control Unit", "quantity": 240, "dueDate": "2027-01-12" }
```

Returns `201`. Validation:

- `productName`: required, 1–120 chars after trim
- `quantity`: required, positive integer
- `dueDate`: required, valid calendar date in `YYYY-MM-DD` (rejects `2026-02-30`)

Invalid input returns `400` with `details` array naming each bad field.

### `PATCH /api/orders/:id`

```json
{ "status": "In Progress" }
```

Allowed statuses: `Pending`, `In Progress`, `Completed`. Returns `404` if the order does not exist, `400` for invalid ID or status.

### `GET /api/health`

`{ "status": "ok" }` for basic health checking.

## Testing

```bash
cd backend && npm test
```

Node's built-in test runner + Supertest against an isolated in-memory SQLite database. Running tests can't modify the dev database.

Coverage:

1. Valid order creation returns 201 with `Pending` default.
2. Invalid quantity and malformed due date return 400 with field-level errors.
3. Status update via PATCH works and bumps `updated_at`.

I ran `npm test` and `npm run build` before submission — both pass.

With more time I would add: missing-field cases, date edge cases (leap years, month boundaries), invalid status, 404 path, pagination boundaries, and a simulated DB failure. CI would run lint + tests + build on every PR.

Frontend tests were skipped — a Vitest render test for `OrdersTable` with a mocked store is the next thing I'd add.

## Scalability

This is a modular monolith on purpose: easy to run, easy to deploy on a single box, boundaries already drawn.

For thousands of orders and concurrent managers:

- **Database:** swap SQLite → managed Postgres. Add composite index on `(status, due_date)` — "pending orders sorted by due date" is the default view.
- **Pagination:** switch from `limit`/`offset` to cursor-based pagination (keyset on `due_date, id`) — offset degrades at scale.
- **Auth:** JWT/session on every endpoint, role-based access (manager/operator/viewer), audit log on status changes.
- **Caching:** 30-second cache on summary counters, invalidated on mutation.
- **Horizontal scaling:** stateless API instances behind a load balancer, file uploads to S3, structured logs with request IDs.
- **Events:** publish `ProductionOrderCreated` / `ProductionOrderStatusChanged` via outbox pattern when downstream systems need to react.
- **Service extraction:** move Order Management to its own service only when team size and deploy cadence justify it.

The API contract doesn't change for any of this — frontend doesn't care what's behind the API.

## Assumptions

- Order has exactly these fields: product name, quantity, due date, status. No customer, SKU, or line items.
- New orders start as `Pending`. Brief said "toggle Pending ↔ In Progress", but with three statuses I implemented a 3-state cycle (Pending → In Progress → Completed → Pending). A real workflow would restrict reopening completed orders by role.
- Dates are calendar dates (`YYYY-MM-DD`), not timestamps.
- Authentication is out of scope (marked optional in brief). The avatar in the header is decorative.
- Priority score, deployment, and JWT auth were skipped — I prioritised core flow, validation, tests, and documentation.
- Seed data is illustrative and safe to delete.

## Business value

A shared production order dashboard gives manufacturing managers a single, current view of what needs to be built, how much, by when, and what's in progress. Replacing scattered spreadsheets and manual status updates with a consistent workflow reduces repetitive coordination, makes overdue work visible, and helps teams focus on exceptions instead of routine follow-ups. This is a practical building block toward SuDu AI's goal of automating 80% of routine operations — the prototype structures operational data so future automation can trigger reminders, prioritise urgent orders, and surface actionable insights, while people keep control of important decisions.

## AI Usage Log

AI tools were used during development. Below are the exact prompts, model, date, and what I did with each output.

### Instance 1 — Project scoping and file structure

**Tool:** ChatGPT (GPT-4o), **2026-12-15**

**Exact prompt:**

> I'm doing a pre-task for a Full Stack Developer role. Need to build a Production Order Dashboard — Vue 3 frontend, Node/Express backend, SQLite. Endpoints: GET/POST /api/orders, PATCH /api/orders/:id. Need validation, at least 2 backend tests, and a README. What's the minimum scope to hit everything in the brief without wasting time?

**Output received (relevant excerpt):**

> Suggested file structure:
> - frontend/src/components/{OrderForm.vue, OrdersTable.vue}
> - frontend/src/stores/orders.js
> - backend/src/{app.js, db.js, routes/orders.js, validation.js}
> - backend/tests/orders.test.js
>
> Use better-sqlite3 for zero-config local dev. Add GET /api/health. Document the schema in the README even though SQLite creates it — the brief lists schema as a deliverable.

**What I did with it:** Used the file structure as a starting point. Kept db.js separate from app.js, put validation in `orders.js` alongside the routes (simpler than a separate file for ~40 lines). Added `/api/health`. Rewrote the AI Usage Log later to use exact prompts (this entry).

### Instance 2 — Backend scaffold

**Tool:** ChatGPT (GPT-4o), **2026-12-15**

**Exact prompt:**

> Scaffold the Express backend: db.js with better-sqlite3 creating a production_orders table (id, product_name, quantity, status, due_date, created_at, updated_at), routes for GET/POST/PATCH, and validation. Use prepared statements. No ORM.

**Output received (excerpt — schema portion):**

```js
db.exec(`
  CREATE TABLE IF NOT EXISTS production_orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_name TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'Pending',
    due_date TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);
```

**What I did with it:** Kept the schema but added CHECK constraints (quantity > 0, product_name length 1–120, status enum) — relying on API validation only felt fragile. Changed PATCH to return explicit 404 when the row isn't found (the scaffold silently returned 200 with no changes). Added `updated_at` bump on status change.

### Instance 3 — Validation and status update logic

**Tool:** ChatGPT (GPT-4o), **2026-12-15**

**Exact prompt:**

> For PATCH /api/orders/:id, the brief says "toggle between Pending and In Progress" but there are three statuses (Pending, In Progress, Completed). Should PATCH accept an arbitrary status from the body, or should the server compute the next status?

**Output received (summary):** Explained the trade-off. Explicit status in body is more RESTful; server-computed transitions bake UI logic into the API. Both have edge cases.

**What I did with it:** Went with explicit `{ status: "In Progress" }` in the body, kept the cycle logic on the frontend (frontend already has the current status). API stays a generic "set status" endpoint — easier to plug into a workflow engine later.

### Instance 4 — Review pass before submission

**Tool:** ChatGPT (GPT-4o), **2026-12-15**

**Exact prompt:**

> Here's my README draft. Point out anything missing vs the pre-task brief — setup, tech choices, architecture diagram, scalability, assumptions, stakeholder paragraph, AI usage log with **exact** prompts.

**Output received (relevant excerpt):**

> Missing: (1) database schema section in README — brief lists schema as deliverable; (2) AI Usage Log says "representative prompt" — brief explicitly asks for the exact prompt; (3) some README language reads like template ("the developer should...") — rewrite in first person.

**What I did with it:** Added schema section, rewrote AI Usage Log with the exact prompts above and real output excerpts, changed template phrasing to first person. Also added `npm run build` to setup instructions.
