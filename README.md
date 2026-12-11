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