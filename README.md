# OnShow – Event Ticket Booking System

**Discover. Book. Experience.**

OnShow is a full-stack Event Ticket Booking System built for the **Incubyte Software Craftsperson Internship Assessment** using Test-Driven Development (**TDD**: `RED -> GREEN -> REFACTOR`), PostgreSQL transactions with row-level locking, and a modular monolithic architecture.

- **Live Website:** [Visit OnShow on Vercel](https://event-ticket-booking-system-fronten-nine.vercel.app/)
- **Source Repository:** [github.com/rayyankhan909/event-ticket-booking-system](https://github.com/rayyankhan909/event-ticket-booking-system)

---

## Table of Contents

- [What OnShow Can Do](#what-onshow-can-do)
- [Key Features](#key-features)
- [Screenshots](#screenshots)
- [Technology Stack & Live Infrastructure](#technology-stack--live-infrastructure)
- [System Architecture & Database Design](#system-architecture--database-design)
- [API Endpoints Overview](#api-endpoints-overview)
- [Local Setup & Installation](#local-setup--installation)
- [Running Tests & Verified Results](#running-tests--verified-results)
- [Repository Structure](#repository-structure)
- [My AI Usage](#my-ai-usage)

---

## What OnShow Can Do

OnShow supports three user journeys end-to-end across a single platform:

1. **Customers & Guests** can browse upcoming events without signing in, search by keyword, filter by city, venue, category, date range, price range, and format, inspect full event pages, choose individual seats on an interactive curved seat map (or pick ticket quantities for general admission), complete a simulated demo payment checkout, access digital passes with unique booking references and QR codes, download PDF tickets, add events to their calendar, and cancel eligible bookings before the event starts.
2. **Event Hosts (Any Authenticated User)** can publish new events directly through a guided 4-step **Create & List Your Event** studio with a live preview card, upload custom event banners, configure ticket tiers or assigned seating sections, track real-time ticket revenue and seat occupancy in an **Event Analytics Dashboard**, edit event settings, add seats, and delete events that have no existing bookings.
3. **Administrators (`ADMIN` role)** have platform-wide access via the **Admin Dashboard** to create, update, add seats to, and delete events (safely blocked when bookings exist) as well as inspect all platform bookings.

---

## Key Features

### 1. Discovery, Search & Filtering (`/`, `/events`, `/explore-events`)
- **Guest-First Browsing:** Visitors can browse the Homepage, Event Details, and Explore Events pages before logging in; authentication is requested only when booking tickets or hosting an event.
- **Homepage Sections:** Hero banner (`Live the Moments`), category navigation bar, `Trending in India`, `India Event Calendar`, `Events Near You`, `Explore by Categories`, `Top Cities`, `Upcoming Concerts & Festivals`, `Stand-Up Comedy & Theatre`, `Browse Events by Venue`, and smooth cross-page section scrolling.
- **Explore All Events Page:** Multi-facet filtering (Category, Date presets & custom Date Range, Price tiers, City/Venue, Format), sorting, Grid/List view toggle, and live city matching (including city synonyms such as `Bengaluru`/`Bangalore` and `Delhi NCR`/`New Delhi`).

### 2. Event Details & Interactive Seat Selection (`/events/:id`, `/events/:id/seats`)
- **Rich Event Details:** Full-width banner image (with automatic category fallback), expandable description (`Read More`), artist lineup (shown when provided), venue location & map links, expandable terms & guidelines, availability badge, native/copy-link sharing, and browser-persisted wishlist saving.
- **Assigned Seating vs. General Admission:**
  - *Assigned-seating events* route customers through an interactive curved SVG stage & multi-section seat map (`VIP`, `Standard`, `Economical`) with live availability stats and hover tooltips.
  - *Temporary Seat Holds:* Selected seats are locked via `SELECT ... FOR UPDATE` for a configurable reservation window (10 minutes default) before payment (`POST /api/events/{id}/seats/reserve`).
  - *General-admission events* support whole-number ticket quantity booking directly through `BookingModal`.

### 3. Simulated Demo Checkout, E-Tickets, QR Codes & PDF Passes (`/payment`, `/my-bookings`, `/my-tickets`)
- **3-Step Demo Payment Flow:** Guided progress bar (`Select Tickets` -> `Payment` -> `Confirmation`) with demo UPI, Card, Net Banking, and Wallet UI options, strict terms confirmation, duplicate-click idempotency protection, and zero collection or storage of real payment credentials.
- **Permanent Booking IDs & QR Codes:** Every confirmed booking stores an immutable 11-character alphanumeric reference (e.g., `ON7K2M9P4QX`) and generates a scannable verification QR code (`GET /api/bookings/{id}/qr`).
- **Downloadable PDF E-Tickets:** Server-generated PDF tickets (`ReportLab` via `GET /api/bookings/{id}/ticket.pdf`) containing event details, booking ID, seat/ticket breakdown, and QR verification, plus an in-app E-Ticket modal, order receipt summary, Google Calendar export link, and pre-event cancellation (`POST /api/bookings/{id}/cancel`).

### 4. Host Your Event & Analytics Dashboard (`/list-event`, `/hosted-events`, `/hosted-events/:id`)
- **4-Step Event Creation Form:** Authenticated `USER` accounts can host events without a separate organizer approval workflow, complete with draft saving, banner upload (`POST /api/events/upload-banner`, PNG/JPG/WEBP/GIF validated by magic bytes up to 5 MB), artist tags, and general-admission tiers or custom assigned-seating builder.
- **Host Analytics & Management:** Real-time revenue, booking count, seat occupancy metrics, attendee/order table with search filtering, inline event settings editor (`PUT /api/events/hosted/{id}`), and confirmation-protected event deletion (`DELETE /api/events/hosted/{id}`).

### 5. Authentication, Profile Drawer & Admin Portal (`/login`, `/register`, `/account`, `/admin`)
- **Secure Auth:** Registration and login with Argon2 password hashing (`pwdlib[argon2]`), PyJWT Bearer tokens, first-time (`"Welcome, [Name]"`) vs. returning (`"Welcome back, [Name]"`) greetings via `last_login_at`, and protected route guards.
- **Profile Side Panel & Account Hub:** Slide-over profile drawer and full `/account` portal displaying live orders (clickable to jump straight to E-Tickets), past bookings, saved wishlist events, and account security details.
- **Admin Dashboard:** Role-protected management interface for creating/editing/deleting events, adding seats, and auditing customer bookings across the platform.

---

## Screenshots

<p align="center">
  <img width="956" alt="OnShow Application Screenshot 1" src="https://github.com/user-attachments/assets/b712c06f-0041-45b3-b6f0-9e04916fadbe" />
</p>

<p align="center">
  <img width="959" alt="OnShow Application Screenshot 2" src="https://github.com/user-attachments/assets/fb82505b-e91d-4ac8-87cf-c8a960d1174d" />
</p>

<p align="center">
  <img width="959" height="485" alt="image" src="https://github.com/user-attachments/assets/a5e7eb91-5981-46d6-b507-e55643501194" />
</p>

<p align="center" >
  <img width="959" height="438" alt="image" src="https://github.com/user-attachments/assets/f24087c6-de34-40c0-b235-437da5d7c5f2" />
</p>

<p align="center" >
  <img width="957" height="474" alt="image" src="https://github.com/user-attachments/assets/4852cd87-d1f8-43b8-a25a-f34b584904c2" />
</p>

<p align="center">
  <img width="956" alt="OnShow Application Screenshot 4" src="https://github.com/user-attachments/assets/d4386c85-a077-48c3-8f61-830b5476f01e" />
</p>

<p align="center">
  <img width="957" alt="OnShow Application Screenshot 5" src="https://github.com/user-attachments/assets/a94a7bd0-1c4e-40a2-a14a-bf354542af22" />
</p>

<p align="center">
  <img width="958" alt="OnShow Application Screenshot 6" src="https://github.com/user-attachments/assets/fe54f3ca-a5f4-4f23-a5dd-9b3749b9a329" />
</p>

<p align="center">
  <img width="957" alt="OnShow Application Screenshot 7" src="https://github.com/user-attachments/assets/89444840-a6fb-42a3-b2e6-2cdf67d31460" />
</p>

<p align="center">
  <img width="958" alt="OnShow Application Screenshot 8" src="https://github.com/user-attachments/assets/3abdd497-d33a-49b8-b253-db837c289896" />
</p>

---

## Technology Stack & Live Infrastructure

| Layer | Technologies Used |
|---|---|
| **Frontend** | React 18, Vite 7, JavaScript, Tailwind CSS 4, React Router 7, Axios, `qrcode` |
| **Backend** | Python 3.10+, FastAPI, Pydantic v2, Uvicorn, `ReportLab` (PDF tickets), `qrcode`, `python-multipart` |
| **Database & ORM** | PostgreSQL, SQLAlchemy 2.0 ORM, Alembic Migrations, `psycopg` |
| **Auth & Security** | JWT (`PyJWT`), Argon2 (`pwdlib[argon2]`), role-based dependencies (`USER` / `ADMIN`), CORS middleware |
| **Testing** | Pytest, HTTPX, Vitest, React Testing Library, JSDOM |
| **Live Hosting** | **Vercel** (Frontend SPA with [vercel.json](frontend/vercel.json)), **Render** (FastAPI API via [render.yaml](render.yaml)), **Neon** (Serverless PostgreSQL) |

> **Deployment Notes:** Payments are simulated for assessment demonstration purposes (no real payment gateway charges). On the free Render backend tier, idle instances cold-start after inactivity, and newly uploaded runtime banner images on container local disk are non-persistent across backend restarts (repository-tracked event banners under `backend/uploads/events/` persist across redeploys).

---

## System Architecture & Database Design

<img width="871" height="440" alt="image" src="https://github.com/user-attachments/assets/2cea6334-7cf6-4fe1-a3e7-f6f9cb935247" />

<img width="2520" height="1426" alt="onshow-high-level-architecture" src="https://github.com/user-attachments/assets/f6cec969-e966-4c89-9d72-0beee7e542b8" />



OnShow follows a three-layer **Modular Monolith** architecture (see [docs/design.md](docs/design.md) and [docs/architecture-decisions.md](docs/architecture-decisions.md)):

1. **Presentation Layer (`frontend/`):** Responsive React SPA with route guards (`ProtectedRoute`), `AuthContext`, modular UI components (`homepage/`, `explore/`, `seats/`, `payment/`, `analytics/`, `profile/`, `auth/`), and Axios interceptors.
2. **Application Layer (`backend/app/`):** FastAPI routers (`auth`, `events`, `seats`, `bookings`, `payments`, `admin`), Pydantic validation schemas, service-layer business rules, and centralized domain exception handling.
3. **Data Layer (PostgreSQL + Alembic):**
   - `users`: User credentials (Argon2 hashes), `role` (`USER`/`ADMIN`), and `last_login_at` for first-time vs. returning greetings.
   - `events`: Event metadata, case-insensitive unique `event_code`, pricing, `total_seats`, `available_seats`, `seating_type`, `seating_sections`, optional `ticket_tiers`, `banner_image`, and `created_by_user_id`.
   - `event_seats`: Per-seat inventory for assigned-seating events (`AVAILABLE`, `RESERVED`, `BOOKED`), temporary `reserved_until` timestamps, and `booking_id`.
   - `bookings`: Immutable `booking_reference` (`ON...`), `ticket_count`, `price_per_ticket` snapshot, `total_amount`, `status` (`CONFIRMED`/`CANCELLED`), and timestamps.
   - `booking_seats`: Line-item snapshot mapping booked seats (`section_name`, `row_label`, `seat_number`, `price_at_booking`) to bookings.
   - `demo_payments`: Simulated checkout transactions with `idempotency_key` protection against double-submission.

### Concurrency & Consistency Safeguards
- Bookings and seat reservations run inside PostgreSQL transactions using row-level locking (`SELECT ... FOR UPDATE`), preventing race conditions and overselling under concurrent requests.
- Ticket price snapshots preserve historical booking totals even if an event's price is later updated.
- Database `CHECK` constraints (`available_seats >= 0`, `ticket_count >= 1`, non-negative prices/totals) act as final invariants, and deleting events with existing bookings is blocked (`ON DELETE RESTRICT` + explicit API conflict error).

---

## API Endpoints Overview

Full request/response contracts are documented in [docs/api-spec.md](docs/api-spec.md), and interactive Swagger UI is available at `/docs` when running the backend:

| Area | Endpoints |
|---|---|
| **Health** | `GET /health`, `GET /api/health` |
| **Authentication** | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` |
| **Public Discovery** | `GET /api/public/events`, `GET /api/public/events/{event_id}`, `GET /api/public/events/{event_id}/seats` |
| **Events & Hosting** | `GET /api/events`, `GET /api/events/search`, `GET /api/events/{event_id}`, `POST /api/events/submit`, `POST /api/events/upload-banner`, `GET /api/events/hosted/me`, `GET /api/events/hosted/{event_id}`, `PUT /api/events/hosted/{event_id}`, `POST /api/events/hosted/{event_id}/add-seats`, `DELETE /api/events/hosted/{event_id}` |
| **Seats & Checkout** | `GET /api/events/{event_id}/seats`, `POST /api/events/{event_id}/seats/reserve`, `DELETE /api/events/{event_id}/seats/reserve`, `POST /api/payments/demo/initiate`, `GET /api/payments/demo/{transaction_id}`, `POST /api/payments/demo/{transaction_id}/confirm` |
| **Bookings & Tickets** | `POST /api/events/{event_id}/book`, `GET /api/bookings/me`, `POST /api/bookings/{booking_id}/cancel`, `GET /api/bookings/{booking_id}/qr`, `GET /api/bookings/{booking_id}/ticket.pdf` |
| **Admin** | `POST /api/events`, `PUT /api/events/{event_id}`, `DELETE /api/events/{event_id}`, `POST /api/events/{event_id}/add-seats`, `GET /api/admin/events`, `GET /api/admin/bookings` |

---

## Local Setup & Installation

### Prerequisites
- Python 3.10+
- PostgreSQL 14+ (verified locally on PostgreSQL 18; hosted on Neon Postgres 18)
- Node.js 18+ and npm
- Git

### 1. Database Setup
Create local development and test databases:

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

Configure `backend\.env` with your PostgreSQL URLs, `CORS_ORIGINS=http://localhost:5173`, and a random 32+ character `JWT_SECRET_KEY`, then apply migrations and start FastAPI:

```powershell
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\python.exe -m app.scripts.seed_admin --name "OnShow Admin" --email "admin@onshow.local" --password "YourStrongPassword"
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

## Running Tests & Verified Results

### Backend (`Pytest` + PostgreSQL)
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

### Frontend (`Vitest` + React Testing Library) & Production Build
```powershell
cd frontend
npm test
npm run build
```

### Latest Verified Suite Results
- **Backend (`pytest`):** **73 passed** (Auth, Events, Search & City filtering, Upload validation/static serving, Seat holds & locking, Bookings & 10-thread concurrency protection, Demo payments, Ticket ID/QR/PDF generation, Hosted event ownership & analytics, Admin endpoints, Database).
- **Frontend (`vitest run`):** **50 passed** across **15 test files** (`AuthPages`, `HomePage`, `ExploreEventsPage`, `EventDetailsPage`, `ChooseSeatsPage`, `PaymentPage`, `TicketBookingAndMyTickets`, `GuestAndListEvent`, `HostAndHostedEvents`, `EventAnalyticsDashboard`, `ProfileAndAccount`, `MyBookingsAndAdmin`, `ProtectedAndAdminErrors`, `EventsAndBooking`, `ImageAndScrollFixes`).
- **Production Build (`vite build`):** **Succeeded** (`202` modules bundled cleanly).

---

## Repository Structure

```text
event-ticket-booking-system/
├── backend/
│   ├── alembic/                  # Versioned database migrations
│   ├── app/
│   │   ├── core/                 # Config, DB session, JWT security, exceptions
│   │   ├── models/               # SQLAlchemy ORM models (User, Event, EventSeat, Booking, BookingSeat, DemoPayment)
│   │   ├── routers/              # FastAPI REST endpoints
│   │   ├── schemas/              # Pydantic request/response schemas
│   │   ├── services/             # Transactional business logic
│   │   └── main.py               # FastAPI app + CORS + /uploads mount
│   ├── tests/                    # Backend unit, API, upload & concurrency tests
│   └── uploads/events/           # Event banner image storage
├── frontend/
│   ├── public/images/            # Brand, hero, category, city & venue assets
│   ├── src/
│   │   ├── api/                  # Axios REST clients
│   │   ├── components/           # Reusable UI & feature modules
│   │   ├── context/              # AuthContext session management
│   │   ├── pages/                # Application routes & views
│   │   ├── tests/                # Vitest & React Testing Library suites
│   │   └── utils/                # Media resolution, filters, formatters & scroll helpers
│   └── vercel.json               # SPA routing fallback for Vercel
├── docs/                         # Design, architecture decisions, API spec & test reports
├── prompts/                      # Preserved AI conversation references
├── render.yaml                   # Render backend deployment blueprint
└── README.md
```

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
  - I am responsible for reviewing, understanding, modifying, implementing, and testing every part of the project—including local PostgreSQL setup, Neon production database migration, Vercel/Render deployment configuration, environment secrets, database migrations, backend logic, frontend components, and automated test verification.
  - AI-generated code and suggestions were verified against the assessment PDF and validated by executing real tests, migrations, and builds rather than accepting outputs blindly.
- **Reflection on Benefits and Limitations:**
  - *Benefits:* AI assistance accelerated requirement breakdown, surfaced important edge cases early (like `SELECT FOR UPDATE` row locking, Python 3.10 ISO date parsing, and snapshot pricing), and helped maintain clean separation of concerns.
  - *Limitations:* AI suggestions can overlook workspace-specific details or generate subtle SQLAlchemy/Pydantic edge-case bugs (which TDD caught immediately, such as functional index expression syntax and date-only query parsing). Maintaining strict TDD, reviewing every commit, and preserving genuine prompt histories in `prompts/` ensures full accountability and confidence for the technical interview.
