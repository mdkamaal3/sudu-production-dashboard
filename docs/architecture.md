# Architecture decision notes

The prototype uses a modular monolith to keep the assessment deliverable easy to run and review. The Vue application owns presentation and client state; the Express API owns validation and business rules; SQLite owns persistence. The browser never connects directly to the database.

The REST contract is deliberately small and resource-oriented. A future version can add filtering, audit events and role-aware transition rules without coupling the UI to SQL. The SQLite adapter is isolated behind the route module's injected database object, making it possible to replace persistence with PostgreSQL while preserving API semantics.

For scale, use a shared PostgreSQL service, stateless API replicas, pagination, indexed query paths, cache for derived summaries and asynchronous domain events for downstream automation. Extracting an Order Management service should be driven by scaling or ownership needs, not done prematurely.
