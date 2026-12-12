# OnShow – System Architecture and Design Document

**Project:** OnShow – Event Ticket Booking System  
**Document Type:** System Architecture and Technical Design  
**Architecture Style:** Modular Monolith  
**Status:** Proposed Architecture  
**Version:** 1.0

---

## 1. Project Overview

OnShow is a web-based event ticket booking platform that enables customers to discover events, explore event details, book tickets, and manage their bookings. It also provides an administrative interface for managing events and ticket availability.

The system is designed with an emphasis on reliability, data consistency, security, maintainability, and future scalability.

The architecture follows a **Modular Monolithic approach**, separating business responsibilities into independent backend modules while maintaining a single deployable backend application.

## 2. Architecture Overview

OnShow consists of three primary layers:

1. **Presentation Layer:** React-based customer and admin interfaces.
2. **Application Layer:** FastAPI backend responsible for business logic, authentication, validation, and API operations.
3. **Data Layer:** PostgreSQL database responsible for persistent and transactional data storage.

### High-Level Architecture

```text
                 CUSTOMERS
                     |
              CUSTOMER REACT SPA
                     |
                     |
                 ADMIN USERS
                     |
                ADMIN ROUTES
                     |
              REACT APPLICATION
                     |
                  REST APIs
                     |
              FASTAPI BACKEND
                     |
          -------------------------
          |          |            |
       Auth       Events       Bookings
       Module     Module        Module
          |          |            |
          -------------------------
                     |
               PostgreSQL
```

The customer and admin interfaces share the React application and backend infrastructure. Access to administrative operations is controlled through backend role-based authorization.

## 3. Technology Stack and Selection Rationale

| Technology | Purpose | Reason for Selection |
|---|---|---|
| React | Frontend | Component-based development and SPA navigation. Preferred over separate static pages because the application has multiple interactive screens and shared UI components. |
| Vite | Frontend tooling | Fast development server and efficient build process compared with heavier frontend build configurations. |
| Tailwind CSS | Styling | Utility-based styling supports consistent, responsive interfaces without maintaining large amounts of custom CSS. |
| Python | Backend language | Readable syntax and a productive ecosystem for backend development. |
| FastAPI | REST API framework | Provides request validation, type hints, automatic API documentation, and asynchronous capabilities. Selected over heavier frameworks because our application primarily requires focused REST APIs. |
| PostgreSQL | Primary database | Provides relational integrity, ACID transactions, foreign keys, constraints, and row-level locking. Preferred over NoSQL as booking data requires strong consistency and relationships. |
| SQLAlchemy | ORM | Supports structured database access, relationships, transactions, and maintainable persistence logic. |
| Alembic | Database migrations | Provides controlled and versioned database schema changes. |
| Pydantic | Data validation | Enforces API request and response structures and validates incoming data. |
| JWT | Authentication | Supports token-based authentication without maintaining application-local login sessions. |
| Argon2 | Password hashing | Provides secure password hashing rather than storing plaintext passwords or using reversible encryption. |
| Pytest and HTTPX | Backend testing | Support automated unit and API integration tests. |
| Vitest and React Testing Library | Frontend testing | Support component and user-interaction testing. |
| Docker Compose | Local infrastructure | Provides a reproducible development environment, including PostgreSQL, without requiring every developer to install database software manually. |
| Git and GitHub | Version control | Maintain source history, collaboration, and traceable development changes. |

Technology choices are based on the current project requirements. Alternatives may be reconsidered if future scale or operational needs justify them.

## 4. Backend Architecture

OnShow uses a **Modular Monolithic Architecture**.

All backend modules run within one FastAPI application but maintain separate responsibilities.

### Proposed Backend Modules

- **Authentication Module:** Registration, login, password verification, JWT handling, and user identity.
- **Event Module:** Event creation, modification, deletion, and event listing.
- **Search Module:** Event filtering by name, venue, category, date, and price.
- **Booking Module:** Ticket reservations, booking history, cancellation, and seat management.
- **Admin Module:** Administrative operations and role-based access control.

Each module will separate:

- Routers – HTTP endpoints and request handling.
- Schemas – Request and response validation.
- Services – Business rules and application operations.
- Models – Database entities and relationships.

Business logic will remain in service layers rather than being embedded directly inside API route handlers.

### Why Not Microservices Initially?

Microservices provide independent deployment and scaling, but introduce additional operational requirements such as service communication, distributed transactions, service discovery, and independent monitoring.

For the current project scope, a modular monolith provides clear separation of responsibilities with simpler deployment, testing, and transaction management.

The module boundaries will be maintained so that individual services can be extracted later if independent scaling or deployment becomes necessary.

## 5. Frontend Architecture

The frontend will be developed as a React Single Page Application (SPA).

React Router will manage navigation without requiring a complete page reload for every route.

### Customer Interface

- Home
- Explore Events
- Event Details
- Book Tickets
- My Tickets / My Bookings

### Administrative Interface

- Admin Dashboard
- Event Management
- Create and Update Events
- Booking Management
- Seat Management

The customer and admin interfaces will share reusable components while maintaining separate route protection and access permissions.

The frontend will communicate with FastAPI through REST APIs using JSON.

Frontend route protection improves user experience, but all authorization decisions will be enforced by the backend.

## 6. Database Design

PostgreSQL will serve as the primary source of truth for OnShow.

The initial database design contains three principal entities.

### Users

Stores registered user information.

Key fields:

- id
- full_name
- email
- password_hash
- role
- created_at

### Events

Stores event information and ticket availability.

Key fields:

- id
- event_code
- name
- venue
- category
- event_datetime
- ticket_price
- available_seats
- created_at
- updated_at

### Bookings

Stores customer booking information and purchase details.

Key fields:

- id
- user_id
- event_id
- ticket_count
- price_per_ticket
- total_amount
- status
- booked_at
- cancelled_at

### Entity Relationships

- One user can have multiple bookings.
- One event can have multiple bookings.
- Each booking belongs to one user and one event.

Foreign keys and database constraints will enforce referential integrity.

The booking record will preserve the ticket price at the time of purchase. Subsequent event price changes will not modify historical booking amounts.

## 7. Data Consistency and Transaction Management

Booking correctness is one of the most important requirements of OnShow.

The system must prevent multiple customers from booking more tickets than an event has available.

Booking operations will use PostgreSQL transactions and row-level locking.

### Booking Transaction Flow

1. Authenticate the customer.
2. Begin a database transaction.
3. Lock the requested event row using `SELECT FOR UPDATE`.
4. Validate event timing and available seats.
5. Create the booking record.
6. Deduct the requested seats.
7. Commit the transaction.

If any operation fails, the transaction will roll back.

Cancellation will follow the same principle: verify ownership and eligibility, update booking status, restore seats, and commit the changes atomically.

This approach protects seat availability and prevents overbooking under concurrent requests.

## 8. Authentication and Security

The application will use JWT-based authentication.

Security measures include:

- Password hashing using Argon2.
- Short-lived access tokens.
- Secure refresh-token management if implemented.
- Role-based authorization for administrative operations.
- Request validation using Pydantic.
- Environment-based configuration for secrets.
- HTTPS in production.
- Protection against unauthorized booking and cancellation operations.

Public registration will always create a regular customer account. Administrative privileges will be assigned through a controlled administrative setup process, not through public registration.

The backend will never trust frontend role information as proof of authorization.

## 9. Scalability and Performance Strategy

The system will initially use a single backend deployment and a PostgreSQL database.

Scaling decisions will be based on measured resource utilization, request volume, database performance, and response latency.

### Vertical Scaling

Increase CPU, RAM, and storage capacity of an existing machine.

This is the simplest initial scaling approach because it does not require additional application instances or distributed infrastructure.

### Horizontal Scaling

Run multiple stateless FastAPI instances behind a load balancer.

This allows the application layer to handle increased traffic and provides instance-level fault tolerance.

The backend will avoid storing essential session or business data in local application memory so that requests can be handled by any healthy instance.

### Scaling Strategy

1. Begin with a single application instance.
2. Measure CPU, memory, response time, and database utilization.
3. Optimize application code and database queries.
4. Increase machine capacity when necessary.
5. Introduce multiple application instances and a highly available load balancer when traffic justifies them.

Both vertical and horizontal scaling are supported as future deployment strategies.

## 10. Caching Strategy

Redis is identified as a future caching component, not an initial dependency.

Caching may be introduced for frequently accessed, relatively stable data such as:

- Public event listings.
- Event details.
- Event categories.
- Frequently requested reference data.

The initial cache strategy will combine:

- **TTL:** Automatically expire cached data after a defined duration.
- **Active invalidation:** Invalidate relevant cache entries after successful database updates.

Cache invalidation must occur only after the corresponding database transaction commits.

Cache stampede protection may use request coalescing, TTL jitter, and controlled cache refresh mechanisms.

Redis will remain an optional performance layer. PostgreSQL will remain the authoritative source of business data.

Final booking decisions, seat deductions, and booking status changes will never rely solely on cached information.

## 11. Database Performance and Reliability

### Indexing

Indexes will be introduced according to actual query patterns.

Initial candidates include:

- Unique index on user email.
- Unique index on event code.
- Indexes supporting upcoming event queries.
- Indexes supporting category and venue filtering.
- Indexes on booking user_id and event_id.

Composite indexes will be considered after evaluating frequently executed queries.

PostgreSQL query plans and `EXPLAIN ANALYZE` will be used to identify performance bottlenecks.

### Connection Pooling

Database connection pooling will control the number of active connections and prevent application instances from overwhelming PostgreSQL.

Connection limits will be planned across all application instances.

### Read Replicas

Read replicas may be introduced when database read traffic becomes a measurable bottleneck.

The primary database will handle all booking writes and consistency-sensitive reads.

Replicas may serve suitable browsing or reporting queries, provided replication lag is acceptable.

## 12. Availability, Failover, and Backup Strategy

The architecture will progressively introduce redundancy as production availability requirements increase.

### Application Availability

Multiple application instances can run behind a managed highly available load balancer.

Health checks will identify unhealthy instances and prevent new requests from being routed to them.

The load-balancing layer itself must also be highly available to avoid becoming a single point of failure.

### Database Availability

A standby PostgreSQL instance may be introduced for failover.

Replication mode will be selected according to durability, latency, and availability requirements.

Failover procedures must prevent split-brain situations and account for transactions whose outcomes may be uncertain during a failure.

### Backup Strategy

Database backups will include:

- Scheduled full backups.
- WAL archiving for point-in-time recovery where supported.
- Backup storage separate from the primary database machine.
- Regular backup restoration tests.

A database replica is not a replacement for backups because accidental changes and deletions can also propagate to replicas.

Recovery Point Objective (RPO) and Recovery Time Objective (RTO) will be finalized according to deployment requirements and budget.

## 13. Observability and Failure Handling

The system will progressively introduce monitoring for:

- CPU and memory utilization.
- API response times.
- Request volume and error rates.
- Database connection usage.
- Slow database queries.
- Database availability.
- Cache availability when Redis is introduced.

Application logs will support troubleshooting without exposing passwords, access tokens, or other sensitive information.

Failure handling will include:

- Request timeouts.
- Controlled retries for suitable operations.
- Rate limiting.
- Clear API error responses.
- Health checks.
- Alerts for critical infrastructure failures.

Booking and payment operations, if payment is integrated, will require idempotency and careful handling of uncertain outcomes.

## 14. Non-Functional Design Objectives

The following are initial planning objectives to be validated through testing and deployment.

| Attribute | Design Objective |
|---|---|
| Performance | Responsive event browsing and booking APIs |
| Reliability | No overselling or inconsistent booking records |
| Scalability | Support growth through measured capacity expansion |
| Security | Authentication, authorization, and secure credential handling |
| Availability | Recover from application and infrastructure failures |
| Maintainability | Modular backend and clear separation of responsibilities |
| Testability | Automated unit, integration, and concurrency tests |
| Recoverability | Backups and tested restoration procedures |

Initial API response-time targets under the defined test workload:

- Event listing: p95 below 300 ms.
- Event search: p95 below 500 ms.
- Event details: p95 below 300 ms.
- Authentication: p95 below 500 ms.
- Booking and cancellation: p95 below 1 second.

These are proposed targets, not measured production performance. External payment processing and browser rendering are excluded.

## 15. Development and Testing Strategy

Development will follow Test-Driven Development (TDD).

Each feature will follow the RED–GREEN–REFACTOR cycle:

1. Write a test describing the expected behaviour.
2. Run the test and verify that it fails for the expected reason.
3. Implement the minimum code required to pass.
4. Refactor while keeping all tests passing.
5. Commit and document the completed change.

Testing will include:

- Backend unit tests.
- API integration tests.
- Frontend component tests.
- Authentication and authorization tests.
- Booking and cancellation tests.
- Database transaction tests.
- Concurrent booking integration tests.

Concurrency tests will use independent database connections and committed transactions to verify that simultaneous bookings cannot oversell event capacity.

## 16. Deployment Roadmap

The architecture will be implemented progressively.

**Phase 1 – Initial Development**

- React SPA.
- FastAPI modular monolith.
- PostgreSQL.
- Docker Compose.
- Automated testing.
- Database migrations.

**Phase 2 – Performance and Reliability**

- Application and database monitoring.
- Query optimization.
- Redis caching when justified.
- Rate limiting.
- Automated database backups.
- Load and concurrency testing.

**Phase 3 – Production Scalability**

- Multiple FastAPI instances.
- Managed load balancing.
- Managed PostgreSQL with standby and failover.
- Read replicas where required.
- Multi-zone deployment.
- Centralized monitoring and alerting.

Infrastructure components will be introduced only when supported by measured requirements.

## 17. Architecture Decision Summary

| Area | Selected Approach |
|---|---|
| Frontend | React Single Page Application |
| Frontend routing | React Router |
| Backend | Modular Monolithic FastAPI |
| API communication | REST and JSON |
| Database | PostgreSQL |
| ORM | SQLAlchemy |
| Migrations | Alembic |
| Authentication | JWT |
| Password hashing | Argon2 |
| Testing | Pytest, HTTPX, Vitest |
| Local infrastructure | Docker Compose |
| Initial scaling | Vertical scaling |
| Future scaling | Horizontal scaling |
| Caching | Redis when justified |
| Cache policy | TTL and active invalidation |
| Database consistency | ACID transactions and row-level locking |
| Future database availability | Replication and failover |
| Backup | Full backups and WAL archiving where supported |
| Architecture evolution | Modular boundaries with future service extraction as an option |

---

**Architecture Principle**

OnShow prioritizes correctness, simplicity, and maintainability in its initial implementation while preserving a clear path toward greater scalability and availability.

The objective is not to introduce every available infrastructure technology at the beginning, but to establish a reliable foundation that can evolve in response to actual application requirements and measured operational needs.
