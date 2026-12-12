## Research and Requirement Analysis

The project requirements were studied to understand the event booking workflow, user roles, booking rules, and seat availability. The system design focuses on secure authentication, accurate seat management, and preventing overbooking.

## Technology Stack

- **Frontend:** React, Vite, Tailwind CSS
- **Backend:** Python, FastAPI
- **Database:** PostgreSQL
- **ORM & Migrations:** SQLAlchemy, Alembic
- **Authentication:** JWT, Argon2
- **Testing:** Pytest, HTTPX, Vitest
- **Tools:** Git, GitHub, Docker Compose

## System Architecture

OnShow follows a three-layer architecture:

1. **Frontend:** React handles the user interface and API communication.
2. **Backend:** FastAPI manages authentication, events, bookings, and business rules.
3. **Database:** PostgreSQL stores users, events, and bookings.

## Database Design

The database contains three main tables:

- **Users:** Stores user details and roles.
- **Events:** Stores event information, ticket prices, and available seats.
- **Bookings:** Stores booking details, ticket counts, prices, and booking status.

## Booking Consistency

Bookings use database transactions and row-level locking to prevent overbooking. Ticket availability is updated only when a booking or cancellation succeeds.

## My AI Usage

This project uses AI tools transparently as engineering collaborators rather than replacements for understanding or ownership.

- **AI Tools Used:**
  - **ChatGPT:** Used during early requirement analysis and architecture exploration, including drafting and structuring the system architecture and design document.
  - **Antigravity:** Used inside the development workspace for repository inspection, structuring engineering decision records, test planning, implementation guidance, debugging support, and documentation updates.
- **How AI Assisted:**
  - Analyzing the assessment requirements, business rules, and edge cases (such as concurrency-safe booking, price snapshots, and role-based authorization).
  - Refining the modular monolith architecture, database schema, and API structure documented in [docs/design.md](docs/design.md) and [docs/architecture-decisions.md](docs/architecture-decisions.md).
  - Planning the Red-Green-Refactor TDD workflow, test cases, and technical documentation.
- **My Responsibility and Ownership:**
  - I am responsible for reviewing, understanding, modifying, implementing, and testing every part of the project—including backend logic, database migrations, frontend components, and automated test suites.
  - AI-generated drafts and suggestions are reviewed critically against the assessment requirements and verified by running tests and inspecting outputs directly rather than accepting them blindly.
- **Reflection on Benefits and Limitations:**
  - *Benefits:* AI assistance accelerated requirement breakdown, surfaced important edge cases early (like `SELECT FOR UPDATE` row locking and snapshot pricing), and helped structure clear technical documentation.
  - *Limitations:* AI suggestions can sometimes introduce unnecessary complexity, overlook workspace-specific constraints, or sound confident even when details need verification. Maintaining strict TDD, reviewing every change, and preserving genuine prompt histories in `prompts/` ensures full accountability and understanding for the technical interview.
