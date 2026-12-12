# OnShow – REST API Specification

**Base URL (local development):** `http://localhost:8000`  
**Interactive Docs (Swagger UI):** `http://localhost:8000/docs`  
**Authentication Scheme:** JWT Bearer Token (`Authorization: Bearer <access_token>`)

---

## Common Error Format

All application errors return JSON with a `detail` message (or FastAPI validation list on `422`):

```json
{
  "detail": "Clear human-readable error message."
}
```

Standard HTTP status codes used across OnShow:
- `200 OK` — Successful read, update, or action
- `201 Created` — Successful resource creation
- `204 No Content` — Successful deletion
- `401 Unauthorized` — Missing, invalid, or expired JWT / invalid login credentials
- `403 Forbidden` — Authenticated user lacks required role (`ADMIN`) or resource ownership
- `404 Not Found` — Requested resource ID does not exist
- `409 Conflict` — Business rule conflict (duplicate email/event code, insufficient seats, past event, duplicate cancellation, deleting event with bookings)
- `422 Unprocessable Content` — Request validation error (invalid category, non-strict-integer quantity, invalid filter range)
- `503 Service Unavailable` — PostgreSQL database unreachable

---

## 1. Health Endpoints

### `GET /health`
- **Auth:** Public
- **Response (`200 OK`):**
  ```json
  { "status": "ok" }
  ```

### `GET /api/health`
- **Auth:** Public
- **Purpose:** Verifies both API availability and PostgreSQL database connectivity (`SELECT 1`).
- **Response (`200 OK`):**
  ```json
  { "status": "ok", "database": "connected" }
  ```
- **Error (`503`):** `{"detail": "Database connection failed."}`

---

## 2. Authentication Endpoints

### `POST /api/auth/register`
- **Auth:** Public (always creates a `USER` account; client-supplied roles are ignored)
- **Request Body:**
  ```json
  {
    "full_name": "Alice Smith",
    "email": "alice@example.com",
    "password": "Password123"
  }
  ```
- **Response (`201 Created`):**
  ```json
  {
    "id": 1,
    "full_name": "Alice Smith",
    "email": "alice@example.com",
    "role": "USER",
    "created_at": "2026-12-12T08:00:00Z"
  }
  ```
- **Errors:** `409` duplicate email, `422` validation failure.

### `POST /api/auth/login`
- **Auth:** Public
- **Request Body:**
  ```json
  {
    "email": "alice@example.com",
    "password": "Password123"
  }
  ```
- **Response (`200 OK`):**
  ```json
  {
    "access_token": "<jwt-token>",
    "token_type": "bearer",
    "user": {
      "id": 1,
      "full_name": "Alice Smith",
      "email": "alice@example.com",
      "role": "USER",
      "created_at": "2026-12-12T08:00:00Z"
    }
  }
  ```
- **Errors:** `401` invalid email or password.

### `GET /api/auth/me`
- **Auth:** Authenticated (`USER` or `ADMIN`)
- **Response (`200 OK`):** Current user profile (`UserResponse`, never includes `password_hash`).
- **Errors:** `401` missing/invalid/expired JWT.

---

## 3. Event Endpoints

Valid `category` enum values: `"concert"`, `"conference"`, `"sports"`, `"theatre"`.

### `GET /api/events`
- **Auth:** Authenticated (`USER` or `ADMIN`)
- **Purpose:** Lists all upcoming events (`event_datetime > now`), sorted chronologically.
- **Response (`200 OK`):** Array of `EventResponse`.

### `GET /api/events/search`
- **Auth:** Authenticated (`USER` or `ADMIN`)
- **Query Parameters (all optional):**
  - `name`: Case-insensitive partial match on event name
  - `venue`: Case-insensitive partial match on venue
  - `category`: `concert` | `conference` | `sports` | `theatre`
  - `start_date`: `YYYY-MM-DD` or ISO-8601 datetime
  - `end_date`: `YYYY-MM-DD` or ISO-8601 datetime
  - `min_price`: Non-negative decimal
  - `max_price`: Non-negative decimal
- **Response (`200 OK`):** Array of matching upcoming `EventResponse` objects.
- **Errors:** `401`, `422` if `start_date > end_date`, `min_price > max_price`, or invalid category/format.

### `GET /api/events/{event_id}`
- **Auth:** Authenticated (`USER` or `ADMIN`)
- **Response (`200 OK`):** Single `EventResponse`.
- **Errors:** `401`, `404` event not found.

### `POST /api/events`
- **Auth:** `ADMIN` only
- **Request Body:**
  ```json
  {
    "event_code": "TECH-2026",
    "name": "PyCon Summit",
    "venue": "Grand Convention Hall",
    "category": "conference",
    "event_datetime": "2026-12-25T18:00:00Z",
    "ticket_price": "120.50",
    "available_seats": 250
  }
  ```
- **Response (`201 Created`):** Created `EventResponse`.
- **Errors:** `401`, `403` non-admin, `409` duplicate `event_code`, `422` validation failure.

### `PUT /api/events/{event_id}`
- **Auth:** `ADMIN` only
- **Request Body:** Same fields as `POST /api/events`.
- **Response (`200 OK`):** Updated `EventResponse`.
- **Errors:** `401`, `403`, `404`, `409` duplicate `event_code`, `422`.

### `DELETE /api/events/{event_id}`
- **Auth:** `ADMIN` only
- **Response (`204 No Content`):** Empty body.
- **Errors:** `401`, `403`, `404`, `409` if bookings exist for this event.

### `POST /api/events/{event_id}/add-seats`
- **Auth:** `ADMIN` only
- **Request Body:** `{"seats": 50}` (`seats` must be a strict positive integer $\ge 1$).
- **Response (`200 OK`):** Updated `EventResponse` with incremented `available_seats`.
- **Errors:** `401`, `403`, `404`, `422`.

---

## 4. Booking Endpoints

### `POST /api/events/{event_id}/book`
- **Auth:** Authenticated (`USER` or `ADMIN`)
- **Request Body:** `{"tickets": 2}` (`tickets` must be a strict whole integer $\ge 1$; strings, floats, booleans, `0`, and negatives are rejected).
- **Concurrency & Rules:** Runs in a PostgreSQL transaction with `SELECT ... FOR UPDATE` on the event row. Snapshots `price_per_ticket` and calculates `total_amount`.
- **Response (`201 Created`):** `BookingResponse` (with `status: "CONFIRMED"` and nested `event` summary).
- **Errors:** `401`, `404` event not found, `409` past/started event or insufficient seats, `422`.

### `GET /api/bookings/me`
- **Auth:** Authenticated (`USER` or `ADMIN`)
- **Response (`200 OK`):** Array of logged-in user's `BookingResponse` objects ordered newest first.

### `POST /api/bookings/{booking_id}/cancel`
- **Auth:** Authenticated (booking owner only; admins cannot cancel another user's booking)
- **Rules:** Runs in a PostgreSQL transaction locking booking and event rows; marks status `CANCELLED`, sets `cancelled_at`, and restores `ticket_count` seats to `events.available_seats`.
- **Response (`200 OK`):** Updated `BookingResponse`.
- **Errors:** `401`, `403` not booking owner, `404` booking not found, `409` already cancelled or event already started.

---

## 5. Admin Oversight Endpoints

### `GET /api/admin/events`
- **Auth:** `ADMIN` only
- **Purpose:** Lists all events (including past events) for administrative management.
- **Response (`200 OK`):** Array of `EventResponse`.

### `GET /api/admin/bookings`
- **Auth:** `ADMIN` only
- **Purpose:** Lists all customer bookings with `user` (`id`, `full_name`, `email`) and `event` summaries.
- **Response (`200 OK`):** Array of `AdminBookingResponse`.
