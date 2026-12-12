# OnShow – Architecture Decision Records (ADR)

**Project:** OnShow – Event Ticket Booking System  
**Document Type:** Engineering Decision Record  
**Current Project Status:** Design & Planning Phase (application source code, database migrations, and automated test suites are not yet implemented)

> This document records the architectural and engineering decisions for OnShow, distinguishing **planned baseline choices** for Phase 1 from **future improvements** reserved for later phases.

---

## ADR-01: Modular Monolith vs. Microservices Architecture

- **Problem or requirement:**  
  OnShow must support user authentication, event discovery/search, ticket booking, cancellation, and admin management while keeping the codebase maintainable and easy to test and deploy.
- **Options considered:**  
  1. Single unstructured monolith (putting business logic directly inside API route handlers).  
  2. Modular monolith (one deployable FastAPI application split internally into Auth, Events, Search, Booking, and Admin modules with Routers, Schemas, Services, and Models).  
  3. Microservices (separate deployable services for Auth, Events, and Bookings with independent databases or APIs).
- **Chosen solution:**  
  **Modular Monolith** (planned for Phase 1).
- **Why this solution was selected:**  
  A modular monolith gives clear separation of concerns between business domains without the operational overhead of network calls, distributed transactions, service discovery, or separate deployments. Crucially, booking tickets requires updating `events` and inserting into `bookings` inside a single ACID database transaction, which is straightforward in one backend connected to one PostgreSQL database.
- **Alternatives rejected and why:**  
  - *Unstructured monolith:* Rejected because mixing HTTP handling, validation, and database queries makes code brittle, hard to read, and difficult to unit test.  
  - *Microservices:* Rejected for the initial scope because distributed transactions across separate booking and event services add significant complexity without a justified scale requirement.
- **Trade-offs and risks:**  
  - All modules share one process and deployment unit, so a bug or resource spike in one module can affect the entire API process.  
  - Care is needed to avoid tight coupling across module internals (e.g., bypassing another module's service boundary).
- **Future improvements:**  
  Maintain clean internal module boundaries so high-traffic modules (such as search or read-heavy event discovery) can be extracted into separate services later if measured demand justifies it.

---

## ADR-02: Core Technology Stack (FastAPI, PostgreSQL, React, and Tailwind CSS)

- **Problem or requirement:**  
  The assessment requires a responsive React + Tailwind CSS SPA frontend and a persistent relational backend API with strong data validation, authentication, and automated testability.
- **Options considered:**  
  - *Backend:* FastAPI vs. Django vs. Express/NestJS.  
  - *Database:* PostgreSQL vs. SQLite vs. MongoDB.  
  - *Frontend:* React (with Vite + Tailwind CSS + React Router + Axios) vs. server-rendered templates or plain CSS.
- **Chosen solution:**  
  **Python + FastAPI** (with Pydantic, SQLAlchemy 2.0, Alembic), **PostgreSQL** (with Docker Compose for reproducible local setup), and **React + Vite + Tailwind CSS** (with React Router and Axios).
- **Why this solution was selected:**  
  - *FastAPI + Pydantic:* Built-in request/response validation, clear type hints, automatic OpenAPI documentation, and straightforward dependency injection for auth and DB sessions.  
  - *PostgreSQL:* True relational integrity (foreign keys, `CHECK` constraints, `NUMERIC` precision for money) and row-level locking (`SELECT FOR UPDATE`), which are essential for reliable ticket booking.  
  - *React + Vite + Tailwind CSS:* Fast local development, reusable UI components across customer and admin views, SPA navigation via React Router, and consistent responsive styling without bulky custom stylesheets.
- **Alternatives rejected and why:**  
  - *NoSQL (e.g., MongoDB):* Rejected because relational integrity between users, events, and bookings and multi-step transactional seat updates are much safer in an ACID relational database.  
  - *In-memory or file-based SQLite:* Rejected as the primary database because the assessment explicitly forbids in-memory databases and SQLite lacks production-grade concurrent write locking comparable to PostgreSQL.  
  - *Django:* Rejected in favor of FastAPI because the project only needs a focused REST API rather than Django's built-in template/admin monolith.
- **Trade-offs and risks:**  
  - FastAPI requires assembling libraries manually (ORM, migrations, auth hashing) compared to an all-in-one framework, increasing initial setup responsibility.  
  - Running PostgreSQL locally requires either a local PostgreSQL installation or Docker Compose.
- **Future improvements:**  
  Add structured observability, query optimization (`EXPLAIN ANALYZE`), and optional Redis caching for read-heavy event listings once measured workload warrants it.

---

## ADR-03: PostgreSQL Transactions and Row-Level Locking for Ticket Booking

- **Problem or requirement:**  
  Booking tickets involves multiple steps: verifying the event exists and is in the future, checking `available_seats`, creating a `bookings` row, and deducting `available_seats` on the `events` row. A partial failure must never leave the database half-updated.
- **Options considered:**  
  1. Non-transactional separate queries (read seats, then update in a separate auto-committed statement).  
  2. Application-level in-memory locks (e.g., Python `threading.Lock`).  
  3. PostgreSQL ACID transactions with row-level pessimistic locking (`SELECT ... FOR UPDATE`).
- **Chosen solution:**  
  **PostgreSQL ACID transactions combined with row-level `SELECT FOR UPDATE` locking** (planned for implementation in the Booking Module).
- **Why this solution was selected:**  
  ACID transactions guarantee *atomicity* (either both the booking insert and seat deduction succeed, or both roll back). Locking the specific event row with `SELECT FOR UPDATE` forces concurrent transactions targeting the *same* event to execute sequentially while allowing bookings for *different* events to run in parallel.
- **Alternatives rejected and why:**  
  - *Separate auto-committed queries:* Rejected because a crash or concurrent request between reading and updating corrupts seat counts.  
  - *Python in-memory locks:* Rejected because they fail as soon as multiple worker processes or backend instances run behind a load balancer.
- **Trade-offs and risks:**  
  - High contention on a single ultra-popular event causes requests for that event to queue briefly while the row lock is held.  
  - Poorly ordered locks could risk deadlocks if multiple rows are locked in inconsistent orders.
- **Future improvements:**  
  Keep transactions short (never call external APIs while holding a DB row lock), set explicit lock/statement timeouts, and validate concurrency behavior using multi-connection integration tests.

---

## ADR-04: Preventing Overselling During Concurrent Bookings

- **Problem or requirement:**  
  If two or more customers try to book the last remaining seats of an event simultaneously, `available_seats` must never become negative and total confirmed tickets must never exceed capacity.
- **Options considered:**  
  1. Checking `available_seats >= tickets` in Python before updating without locking.  
  2. Optimistic concurrency control (version column + retry loop).  
  3. Pessimistic row-level locking (`SELECT ... FOR UPDATE`) backed by a database `CHECK (available_seats >= 0)` constraint.
- **Chosen solution:**  
  **Pessimistic locking (`SELECT FOR UPDATE`) + database-level `CHECK (available_seats >= 0)` constraint** (planned).
- **Why this solution was selected:**  
  In a classic read-check-write race condition, two users can both read `2` available seats and both book `2`, overselling to `-2`. With `SELECT FOR UPDATE`, the second transaction waits until the first commits, then reads the updated `0` seats and cleanly rejects the request with a clear conflict error. Adding a PostgreSQL `CHECK` constraint provides defense-in-depth at the storage layer.
- **Alternatives rejected and why:**  
  - *Check-then-update without locking:* Rejected due to classic race conditions under concurrent load.  
  - *Optimistic locking with retries:* Rejected for Phase 1 because under hot-event contention, repeated retry loops add code complexity compared to row-level locking on a single event row.
- **Trade-offs and risks:**  
  - Requests for the exact same event serialize briefly on that row lock, slightly increasing tail latency under heavy simultaneous bursts for one event.
- **Future improvements:**  
  Write dedicated concurrency integration tests using independent database connections/sessions to verify zero overselling, and monitor lock wait times if high-burst ticket drops become a requirement.

---

## ADR-05: Preserving Ticket Price at Booking Time

- **Problem or requirement:**  
  Admins can update an event's `ticket_price` over time. Historical bookings must still display the exact price per ticket and total amount the customer agreed to at the time of purchase.
- **Options considered:**  
  1. Compute booking totals dynamically by joining `bookings.ticket_count * events.ticket_price`.  
  2. Snapshot `price_per_ticket` and `total_amount` directly on the `bookings` table when the booking is created.
- **Chosen solution:**  
  **Store `price_per_ticket` and `total_amount` as snapshots on each `bookings` record** using exact decimal (`NUMERIC`) types (planned).
- **Why this solution was selected:**  
  Preserving the price at purchase time guarantees auditability and financial accuracy. If an admin later raises or discounts an event's ticket price, existing customer receipts and booking histories remain unchanged. Using `NUMERIC` / Python `Decimal` avoids floating-point rounding errors.
- **Alternatives rejected and why:**  
  - *Dynamic calculation from `events.ticket_price`:* Rejected because any admin price edit would retroactively alter past booking totals, violating the assessment's business rules.
- **Trade-offs and risks:**  
  - Slight data duplication (storing `price_per_ticket` on every booking row in addition to `events.ticket_price`), which is negligible and standard practice for order/booking records.
- **Future improvements:**  
  If discounts, promo codes, or taxes are added later, extend the booking snapshot fields (e.g., subtotal, discount, tax) rather than recalculating from mutable catalog prices.

---

## ADR-06: Blocking Event Deletion When Bookings Exist

- **Problem or requirement:**  
  Admins can delete events (`DELETE /api/events/{id}`), while customers rely on their booking history (`GET /api/bookings/me`) and relational integrity (`bookings.event_id` → `events.id`).
- **Options considered:**  
  1. Cascade delete (`ON DELETE CASCADE`), silently wiping out customer bookings when an event is deleted.  
  2. Set `event_id` to `NULL` (`ON DELETE SET NULL`), leaving orphaned bookings without event details.  
  3. Restrict deletion (`ON DELETE RESTRICT`) and return a `409 Conflict` error if bookings already exist for that event.
- **Chosen solution:**  
  **Restrict deletion when bookings exist** (`ON DELETE RESTRICT` + explicit service-layer check returning `409 Conflict`) (planned).
- **Why this solution was selected:**  
  Silently erasing a customer's confirmed or historical booking records violates data integrity and creates a poor, confusing user experience. Blocking deletion when bookings exist protects customer records and forces deliberate handling of committed events.
- **Alternatives rejected and why:**  
  - *Cascade delete:* Rejected because deleting an event would destroy historical booking records and financial totals.  
  - *Nullifying `event_id`:* Rejected because bookings would lose required event metadata (name, venue, datetime).
- **Trade-offs and risks:**  
  - An admin cannot hard-delete an event once even a single booking (confirmed or cancelled) references it.
- **Future improvements:**  
  Introduce an event cancellation or soft-delete workflow (e.g., `status = 'CANCELLED'` / `is_archived`) that hides the event from new bookings while preserving historical booking records and optionally refunding/notifying ticket holders.

---

## ADR-07: Authentication and Role-Based Admin Authorization

- **Problem or requirement:**  
  The API must authenticate users securely, prevent password exposure, allow public signup for customers, and restrict event creation/editing/deletion and seat additions strictly to administrators.
- **Options considered:**  
  1. Server-side session cookies vs. stateless JWT bearer tokens.  
  2. Allowing a `role` field in public registration vs. enforcing `USER` role on registration and provisioning admins separately.  
  3. Frontend-only route hiding vs. backend-enforced role authorization.
- **Chosen solution:**  
  **Stateless JWT access tokens + Argon2 password hashing (`pwdlib`) + strict backend role-based authorization (`USER` / `ADMIN`)**, with public registration always assigning `USER` and admin accounts provisioned through a controlled setup/seed process (planned).
- **Why this solution was selected:**  
  - *Argon2:* Modern memory-hard password hashing algorithm resistant to brute-force and GPU attacks; plaintext passwords are never stored or returned.  
  - *Stateless JWT:* Fits a decoupled React SPA + FastAPI REST API and allows horizontal scaling later without shared server-side session memory.  
  - *Backend RBAC + locked registration role:* Prevents privilege escalation where a malicious user sends `"role": "ADMIN"` in a signup request or bypasses React Router guards via Postman/curl.
- **Alternatives rejected and why:**  
  - *Accepting `role` during registration:* Rejected as a critical security vulnerability (privilege escalation).  
  - *Frontend-only role checks:* Rejected because client-side code can always be bypassed; frontend guards are strictly for UX.
- **Trade-offs and risks:**  
  - Standard stateless JWTs cannot be immediately revoked before expiration without adding a token blocklist or short expiry + refresh token rotation.
- **Future improvements:**  
  Keep access tokens short-lived, add refresh-token management with revocation support if required, enforce HTTPS in production, and add rate limiting on login/register endpoints.

---

## ADR-08: Scaling, Database Reliability, Backups, and Recovery Strategy

- **Problem or requirement:**  
  While OnShow begins as a single-instance application, the architecture must support growth and protect against data loss or infrastructure failures without over-engineering Phase 1.
- **Options considered:**  
  1. Provisioning multi-region clusters, Redis caches, and read replicas from day one.  
  2. Starting with a single stateless backend and single PostgreSQL instance, with a documented phased path for scaling, caching, replication, and backups.
- **Chosen solution:**  
  **Phased evolution** (planned): start simple with stateless FastAPI + PostgreSQL in Phase 1, then introduce monitoring, query tuning, optional Redis caching, rate limiting, automated backups, and multi-instance/standby replication in Phases 2–3 based on measured need.
- **Why this solution was selected:**  
  Adding complex distributed infrastructure prematurely increases failure modes and development time before real traffic exists. Designing the FastAPI backend to be *stateless* from day one ensures vertical and horizontal scaling remain straightforward later, while recognizing that PostgreSQL remains the source of truth (never trusting a cache for seat deductions).
- **Alternatives rejected and why:**  
  - *Premature distributed caching and replicas:* Rejected for Phase 1 because stale cache reads or replica lag on booking checks could introduce overselling bugs if misapplied.
- **Trade-offs and risks:**  
  - A single backend and single database instance represent a single point of failure until Phase 2/3 redundancy (load balancer, standby failover, automated WAL backups) is deployed.
- **Future improvements:**  
  - Add automated scheduled backups + WAL archiving (since replicas do not protect against accidental deletions).  
  - Introduce Redis with TTL + post-commit active invalidation for read-heavy event browsing only.  
  - Add read replicas for suitable browsing queries and standby PostgreSQL failover when availability requirements demand it.

---

## ADR-09: Test-Driven Development (TDD) with Red-Green-Refactor

- **Problem or requirement:**  
  The assessment emphasizes correctness (especially around booking rules, authorization, and concurrency) and explicitly requires a verifiable TDD workflow (`RED` → `GREEN` → `REFACTOR`) visible in the test suite and commit history.
- **Options considered:**  
  1. Build the entire application first and write tests at the end ("test-after").  
  2. Follow strict TDD (`RED` → `GREEN` → `REFACTOR`) per feature using Pytest + HTTPX for backend and Vitest + React Testing Library for frontend.
- **Chosen solution:**  
  **Strict Red-Green-Refactor TDD** (planned for Phases 4–6).
- **Why this solution was selected:**  
  Writing a failing test first forces clear thinking about API contracts, edge cases, and error responses before coding. Running the test to confirm it fails (`RED`) verifies the test actually checks the requirement; writing minimal code to pass (`GREEN`) avoids over-engineering; and refactoring with passing tests (`REFACTOR`) keeps code clean without regressions.
- **Alternatives rejected and why:**  
  - *Test-after development:* Rejected because it often leads to missed edge cases, tightly coupled code that is hard to test, and violates the assessment's core process requirement.
- **Trade-offs and risks:**  
  - Initial feature velocity feels slightly slower compared to writing unverified code directly, and requires keeping test databases isolated and clean between runs.
- **Future improvements:**  
  Integrate automated test runs into CI (e.g., GitHub Actions) alongside coverage reporting and concurrency stress tests as the codebase grows.
