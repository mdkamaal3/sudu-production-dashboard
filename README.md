# SuDu AI — Production Order Dashboard

A full-stack prototype for viewing, creating and updating manufacturing production orders. Built for the SuDu AI Full Stack Developer pre-task using Vue 3, Pinia, Node.js/Express and SQLite.

## Features

- Production order table with Order ID, product, quantity, status and due date.
- Create orders with client-side required fields and server-side validation.
- Advance status through **Pending → In Progress → Completed → Pending**.
- Summary metrics for total, pending, in-progress and completed orders.
- Persistent SQLite storage, parameterised SQL statements and basic API error handling.
- Responsive layout, semantic landmarks, labelled controls, keyboard-operable buttons and accessible status text.
- Backend automated tests for successful creation, invalid input and status updates.

## Technology choices

| Layer | Choice | Reason |
|---|---|---|
| Frontend | Vue 3 + Vite | Component-based, lightweight SPA with a fast development/build workflow. |
| State | Pinia | Official lightweight Vue state management; keeps API-backed order state in one store. |
| Backend | Node.js + Express | Small, modular REST API with straightforward middleware and routing. |
| Database | SQLite + better-sqlite3 | Zero external database service for a self-contained assessment prototype; transactions and prepared statements are available. |
| Security baseline | Helmet, restricted CORS, JSON size limit, parameterised queries | Adds sensible HTTP headers, narrows browser origins and reduces common input/query risks. |
| Tests | Node test runner + Supertest | Exercises API behaviour over HTTP without requiring a separately running server. |

## Architecture

```text
Browser (Vue 3 SPA)
  ├── App.vue / OrderForm / OrdersTable
  └── Pinia orders store
          │ HTTP / JSON
          ▼
Node.js + Express API
  ├── GET    /api/orders
  ├── POST   /api/orders
  ├── PATCH  /api/orders/:id
  └── validation + error handling
          │ prepared SQL statements
          ▼
SQLite (production_orders table)
```

The frontend does not access the database directly. All reads and writes pass through the REST API. The API and persistence layer are separated so the storage implementation can later be replaced without changing the dashboard contract.

## Project structure

```text
sudu-production-dashboard/
├── backend/
│   ├── src/             # Express app, routes, database and seed script
│   ├── tests/           # API tests
│   └── .env.example
├── frontend/
│   ├── src/components/  # Order form and orders table
│   ├── src/stores/      # Pinia store and API calls
│   └── .env.example
├── docs/
└── README.md
```

## Prerequisites

- Node.js 20 LTS or later (Node 20+ recommended)
- npm
- Git (for version control)

## Run locally

Open two terminals from the repository root.

### 1. Start the backend

```bash
cd backend
cp .env.example .env
npm install
npm run seed   # optional: adds sample orders to an empty database
npm run dev
```

The API runs at `http://localhost:4000`. SQLite is created automatically at `backend/data/orders.sqlite` on first start.

### 2. Start the frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open the Vite URL shown in the terminal (normally `http://localhost:5173`). Set `VITE_API_URL` in `frontend/.env` if the API is hosted elsewhere. Set `FRONTEND_ORIGIN` in `backend/.env` to the exact deployed frontend origin before deployment.

### 3. Production build

```bash
cd frontend
npm run build
```

The generated static site is written to `frontend/dist`. Deploy it to a static host and deploy the backend to a Node-compatible host with persistent disk storage for the SQLite database. For production, configure HTTPS, secrets/environment variables, database backups and a strict CORS origin.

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
Request body:

```json
{ "productName": "Industrial Control Unit", "quantity": 240, "dueDate": "2027-01-12" }
```

Returns `201 Created`. Product name is required (maximum 120 characters), quantity must be a positive integer and due date must be a real `YYYY-MM-DD` date. Invalid input returns `400` with field-level details.

### `PATCH /api/orders/:id`
Request body:

```json
{ "status": "In Progress" }
```

Allowed statuses: `Pending`, `In Progress`, `Completed`. Returns `404` when the order does not exist and `400` for an invalid ID or status.

### `GET /api/health`
Returns `{ "status": "ok" }` for basic service health checking.

## Testing strategy

Backend tests use Node's built-in test runner and Supertest against an isolated in-memory SQLite database. This keeps tests repeatable and prevents test data from modifying the developer's local database.

```bash
cd backend
npm install
npm test
```

Coverage in this prototype:

1. A valid production order is created and returned with the default `Pending` status.
2. Invalid quantity and malformed due date are rejected with `400` and validation details.
3. An existing order's status can be updated through the PATCH endpoint.

Before production release, I would add tests for missing fields, date edge cases, invalid status, non-existent IDs, pagination, database failures and frontend form/table behaviour. CI should run linting, tests and the frontend production build on every pull request.

## Scalability and production evolution

This prototype is intentionally a modular monolith: it keeps deployment and local setup simple while preserving clear API, domain and persistence boundaries.

For thousands of orders and concurrent users, I would:

- Move from local SQLite to managed PostgreSQL, add indexes on `due_date`, `status` and frequently filtered columns, and use cursor-based pagination for large result sets.
- Add authentication and role-based authorisation (for example, manager, planner and operator roles), audit history for every status change, and request-level correlation IDs.
- Add caching for read-heavy dashboard summaries, with explicit invalidation on order mutations.
- Run stateless API instances behind a load balancer; store uploaded documents and other shared assets in object storage rather than local disk.
- Add structured logs, metrics, tracing, health/readiness probes, database backups and automated migrations.
- Use a queue/event bus (Kafka or a managed equivalent) for downstream events such as `ProductionOrderCreated` and `ProductionOrderStatusChanged` when asynchronous workflows become necessary.
- If domain complexity and team ownership justify it, extract Order Management into a separately deployable service. Publish versioned events through an outbox pattern to avoid losing events between database commits and message publication. Keep service boundaries based on business capabilities rather than splitting prematurely.
- Introduce CI/CD with automated tests, dependency/security scanning, environment-specific configuration and staged deployments.

SQLite is appropriate for a compact assessment and a single-instance prototype, not the recommended shared database for a horizontally scaled production service. A multi-instance deployment must use a shared server database.

## Assumptions and trade-offs

- A production order has a product name, positive whole-number quantity, due date and one of three statuses.
- New orders start as `Pending`; the dashboard cycles status in the order Pending → In Progress → Completed → Pending for demo purposes. A real manufacturing workflow would normally restrict reopening/completion transitions by role and business rules.
- Dates are stored as ISO date strings (`YYYY-MM-DD`) and treated as calendar dates, not timestamps.
- Authentication is optional in the brief and is not implemented in this prototype. The demo avatar is decorative and does not represent an authenticated user.
- The priority score, deployment and external integrations are not included; core CRUD behaviour, validation, tests and architecture documentation take priority.
- The sample seed data is illustrative only and can be removed from the local database.

## Business value for non-technical stakeholders

A shared production order dashboard gives manufacturing managers a single, current view of what needs to be made, how much is required, when it is due and whether work has started or finished. Replacing scattered spreadsheets and manual status updates with a consistent workflow reduces repetitive coordination, makes overdue or stalled work easier to spot and helps teams focus on exceptions instead of routine follow-ups. This is a practical building block toward SuDu AI's goal of automating 80% of routine operations: the prototype structures operational data so future automation can trigger reminders, prioritise urgent orders, coordinate hand-offs and surface actionable insights while people retain control of important production decisions.

## AI Usage Log

AI assistance was used during development and documentation. The following records describe the prompts and how the output was applied.

### Instance 1 — Requirements interpretation and implementation plan

**Exact prompt provided:**

> Full Stack Developer Pre-Task: Build a Production Order Dashboard for SuDu AI's ERP platform. Use Vue.js (Vue 3 preferred), Node.js/Express and a lightweight database. Implement GET /api/orders, POST /api/orders and PATCH /api/orders/:id; validate positive quantity and due date; include at least two backend unit tests; document architecture, scalability, assumptions, business alignment and AI usage.

**Relevant AI output:** A proposed modular implementation using Vue 3 components, Pinia for shared order state, an Express REST API, SQLite persistence, validation, automated API tests and a README with scalability considerations.

**How it was used:** The architecture and checklist were used as a starting point. The code was then organised into separate frontend components/store and backend database/router/app modules. The API contract and validation behaviour are visible in the source files and tests.

### Instance 2 — Code scaffolding and review

**Exact prompt provided:**

> Build the deliverable as a clean Vue 3 + Pinia frontend and Express + SQLite backend, with validation, status updates, tests, seed data, and the required README/AI Usage Log. Keep the implementation focused on the exact brief.

**Relevant AI output:** Initial source code for the Vue dashboard, Pinia store, Express endpoints, SQLite schema, seed script, backend tests, and documentation structure.

**How it was used:** The generated scaffold was incorporated and adapted into this repository. The developer should install dependencies, run the test suite, review the implementation, and make any final changes before submission. AI assistance does not replace the candidate's responsibility to understand and explain the code.

## Candidate review before submission

- [ ] Install backend and frontend dependencies and run the app locally.
- [ ] Run `npm test` in the backend and confirm all tests pass.
- [ ] Run `npm run build` in the frontend.
- [ ] Review every file and be ready to explain the architecture, validation and trade-offs.
- [ ] Replace sample data if desired; do not commit `.env`, `node_modules` or a local database file.
- [ ] Create a **public** GitHub repository and push the project source.
- [ ] Open the repository in a private/incognito browser window to confirm it is publicly accessible.
- [ ] Submit the repository URL only through the SuDu AI assessment submission form.
