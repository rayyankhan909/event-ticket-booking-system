# OnShow – Event Ticket Booking System

OnShow is a full-stack Event Ticket Booking System built for the Incubyte Software Craftsperson Internship Assessment using Test-Driven Development (TDD).

---

## Research and Requirement Analysis

The project requirements were studied to understand the event booking workflow, user roles, booking rules, and seat availability. The system design focuses on secure authentication, accurate seat management, and preventing overbooking.

## Key Features

- **Authentication & Authorization:** User registration and login with Argon2 password hashing (`pwdlib`) and stateless JWT bearer authentication; role-based access control (`USER` and `ADMIN`).
- **Event Discovery & Search:** Browse upcoming events (`GET /api/events`) and search/filter by name, venue, category (`concert`, `conference`, `sports`, `theatre`), date range, and price range (`GET /api/events/search`).
- **Concurrency-Safe Ticket Booking:** Book whole-number ticket quantities (`>= 1`) with PostgreSQL transactions and `SELECT ... FOR UPDATE` row-level locking, price-at-booking snapshots, and automatic rejection of past or under-capacity events.
- **My Bookings & Cancellation:** View personal booking history (`GET /api/bookings/me`) and cancel eligible bookings before an event starts (`POST /api/bookings/{id}/cancel`), restoring seats atomically.
- **Admin Dashboard:** Create, update, and delete events (deletion blocked when bookings exist), add seats (`POST /api/events/{id}/add-seats`), and review all events and customer bookings.

## Technology Stack

- **Frontend:** React, Vite, Tailwind CSS, React Router, Axios
- **Backend:** Python 3.10+, FastAPI, Pydantic, Uvicorn
- **Database:** PostgreSQL
- **ORM & Migrations:** SQLAlchemy 2.0, Alembic
- **Authentication:** JWT (`PyJWT`), Argon2 (`pwdlib[argon2]`)
- **Testing:** Pytest, HTTPX, Vitest, React Testing Library
- **Tools:** Git, GitHub

## System Architecture

OnShow follows a three-layer modular monolithic architecture (detailed in [docs/design.md](docs/design.md) and [docs/architecture-decisions.md](docs/architecture-decisions.md)):

1. **Frontend:** React SPA handles customer and admin interfaces, client-side validation, and REST API communication via Axios.
2. **Backend:** FastAPI modular monolith separates Routers, Schemas, Services, and Models for Auth, Events, Search, Bookings, and Admin.
3. **Database:** PostgreSQL stores `users`, `events`, and `bookings` with foreign keys, check constraints, and Alembic-managed migrations.

## Database Design

The database contains three main tables:

- **Users (`users`):** Stores `id`, `full_name`, `email` (unique), `password_hash`, `role` (`USER`/`ADMIN`), and `created_at`.
- **Events (`events`):** Stores `id`, `event_code` (case-insensitive unique), `name`, `venue`, `category`, `event_datetime`, `ticket_price` (`NUMERIC(10,2)`), `available_seats`, `created_at`, `updated_at`.
- **Bookings (`bookings`):** Stores `id`, `user_id`, `event_id`, `ticket_count`, `price_per_ticket`, `total_amount`, `status` (`CONFIRMED`/`CANCELLED`), `booked_at`, `cancelled_at`.

## Booking Consistency

Bookings use database transactions and row-level locking (`SELECT ... FOR UPDATE`) to prevent overbooking under concurrent requests. Ticket availability is updated only when a booking or cancellation commits, and database `CHECK (available_seats >= 0)` constraints act as a final safeguard.

## API Documentation

Full endpoint specifications are documented in [docs/api-spec.md](docs/api-spec.md). When the backend server is running, interactive Swagger docs are also available at `http://localhost:8000/docs`.

---

## Prerequisites

- Python 3.10+
- PostgreSQL 14+ (verified locally on PostgreSQL 18)
- Node.js 18+ and npm
- Git

## Local Setup & Installation

### 1. Database Setup

Create two PostgreSQL databases (one for development, one for automated tests):

```sql
CREATE DATABASE onshow_db;
CREATE DATABASE onshow_test_db;
```

### 2. Backend Setup

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
copy .env.example .env
```

Edit `backend\.env` with your PostgreSQL credentials and a strong random `JWT_SECRET_KEY` (at least 32 characters). Then apply Alembic migrations:

```powershell
.\.venv\Scripts\alembic.exe upgrade head
```

(Optional) Create an administrator account:

```powershell
.\.venv\Scripts\python.exe -m app.scripts.seed_admin --name "OnShow Admin" --email "admin@onshow.local" --password "YourStrongPassword"
```

Start the FastAPI backend:

```powershell
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

### 3. Frontend Setup

```powershell
cd frontend
npm install
copy .env.example .env
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Running Tests

### Backend Tests (Pytest + PostgreSQL)

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

### Frontend Tests (Vitest + React Testing Library) & Production Build

```powershell
cd frontend
npm test
npm run build
```

## Test Report

All automated checks pass on the latest build—see [docs/test-report.md](docs/test-report.md) for the complete breakdown:

- **Backend (`pytest -v`):** **50 passed** (Auth, Events, Search, Bookings, Admin, Database, and 10-thread PostgreSQL concurrency protection).
- **Frontend (`npm test`):** **8 passed** across 4 test suites (Auth pages, Events & Booking modal, My Bookings & Cancellation, Protected Routes & Admin Dashboard).
- **Production Build (`npm run build`):** **Succeeded** (`vite build`).

## Screenshots

*(Pending manual capture from live browser session: add screenshots of Home, Events Search/Booking, My Bookings, and Admin Dashboard under `docs/screenshots/` and embed them here.)*
<img width="956" height="538" alt="Screenshot 2026-12-14 120153" src="https://github.com/user-attachments/assets/b712c06f-0041-45b3-b6f0-9e04916fadbe" />

<img width="959" height="440" alt="Screenshot 2026-12-14 120319" src="https://github.com/user-attachments/assets/fb82505b-e91d-4ac8-87cf-c8a960d1174d" />

<img width="959" height="437" alt="Screenshot 2026-12-14 120355" src="https://github.com/user-attachments/assets/09e74a69-7f2a-4b29-9976-9e56d827508a" />

<img width="956" height="473" alt="Screenshot 2026-12-14 120607" src="https://github.com/user-attachments/assets/d4386c85-a077-48c3-8f61-830b5476f01e" />

<img width="957" height="438" alt="Screenshot 2026-12-14 115947" src="https://github.com/user-attachments/assets/a94a7bd0-1c4e-40a2-a14a-bf354542af22" />

<img width="958" height="539" alt="Screenshot 2026-12-14 120634" src="https://github.com/user-attachments/assets/fe54f3ca-a5f4-4f23-a5dd-9b3749b9a329" />

<img width="957" height="441" alt="Screenshot 2026-12-14 120458" src="https://github.com/user-attachments/assets/89444840-a6fb-42a3-b2e6-2cdf67d31460" />

<img width="958" height="536" alt="Screenshot 2026-12-14 120539" src="https://github.com/user-attachments/assets/3abdd497-d33a-49b8-b253-db837c289896" />


## Repository

- **GitHub:** `https://github.com/rayyankhan909/event-ticket-booking-system.git`

---

## My AI Usage

This project uses AI tools transparently as engineering collaborators rather than replacements for understanding or ownership.

- **AI Tools Used:**
  - **ChatGPT:** Used during early requirement analysis and architecture exploration, including drafting and structuring the system architecture and design document.
  - **Antigravity:** Used inside the development workspace for repository inspection, structuring engineering decision records, test-driven implementation across backend and frontend, debugging support, and documentation updates.
- **How AI Assisted:**
  - Analyzing the assessment requirements, business rules, and edge cases (such as concurrency-safe booking, price snapshots, strict integer validation, and role-based authorization).
  - Refining the modular monolith architecture, database schema, and API structure documented in [docs/design.md](docs/design.md), [docs/architecture-decisions.md](docs/architecture-decisions.md), and [docs/api-spec.md](docs/api-spec.md).
  - Guiding Red-Green-Refactor TDD cycles for backend (Pytest + HTTPX + PostgreSQL) and frontend (Vitest + React Testing Library), as well as writing technical documentation.
- **My Responsibility and Ownership:**
  - I am responsible for reviewing, understanding, modifying, implementing, and testing every part of the project—including local PostgreSQL setup, environment secrets, database migrations, backend logic, frontend components, and automated test verification.
  - AI-generated code and suggestions were verified against the assessment PDF and validated by executing real tests, migrations, and builds rather than accepting outputs blindly.
- **Reflection on Benefits and Limitations:**
  - *Benefits:* AI assistance accelerated requirement breakdown, surfaced important edge cases early (like `SELECT FOR UPDATE` row locking, Python 3.10 ISO date parsing, and snapshot pricing), and helped maintain clean separation of concerns.
  - *Limitations:* AI suggestions can overlook workspace-specific details or generate subtle SQLAlchemy/Pydantic edge-case bugs (which TDD caught immediately, such as functional index expression syntax and date-only query parsing). Maintaining strict TDD, reviewing every commit, and preserving genuine prompt histories in `prompts/` ensures full accountability and confidence for the technical interview.
