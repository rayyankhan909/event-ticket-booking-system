# OnShow – Automated Test Report

**Date:** 2026-12-12  
**Overall Status:** All Automated Suites Passing

---

## 1. Backend Test Suite (`pytest` + `HTTPX` + PostgreSQL)

- **Command:** `.\.venv\Scripts\python.exe -m pytest -v` (executed in `backend/`)
- **Database:** Real PostgreSQL (`onshow_test_db` via `TEST_DATABASE_URL`)
- **Result:** **50 passed, 0 failed** (`13.41s`)

### Coverage by Module
- `tests/test_health.py` (1 test): `GET /health` returns `200 {"status": "ok"}`.
- `tests/test_database.py` (8 tests): Settings loading, PostgreSQL connection checks on `onshow_db` and `onshow_test_db`, `get_db` lifecycle, `DatabaseConnectionError` handling, `GET /api/health` connected (`200`) and failure (`503`).
- `tests/test_auth.py` (7 tests): Argon2 password hashing (`pwdlib`), registration (`201`), client-supplied admin role ignored, duplicate email rejection (`409`), login JWT issuance (`200`), wrong credentials rejection (`401`), `GET /api/auth/me` token verification (missing/invalid/expired `401`).
- `tests/test_events.py` (5 tests): Admin-only guards (`401`/`403`), event creation (`201`), category enum validation (`concert`, `conference`, `sports`, `theatre`), case-insensitive duplicate `event_code` rejection (`409`), upcoming event filtering, get/update/delete event.
- `tests/test_event_search.py` (4 tests): Auth requirement (`401`), filtering by `name`, `venue`, `category`, `start_date`/`end_date` (both ISO timestamps and `YYYY-MM-DD` date strings), `min_price`/`max_price`, invalid range rejection (`422`).
- `tests/test_bookings.py` (13 tests): Auth guard, strict integer rejection (`0`, `-1`, `-5`, `1.5`, `"2"`, `True`, `False`, `None`), past-event and insufficient-seat rejection (`409`), seat deduction, price snapshot isolation after admin price updates, owner-only cancellation (`403` for other user/admin), post-start cancellation rejection (`409`), duplicate cancellation rejection (`409`), seat restoration, blocking event deletion when bookings exist (`409`).
- `tests/test_concurrency.py` (1 test): 10 concurrent threads attempting to book 2 tickets each on a 5-seat event using independent PostgreSQL sessions (`SELECT ... FOR UPDATE`); exactly 2 succeed (4 seats booked), 8 receive `ConflictError`, `available_seats == 1`, zero overselling.
- `tests/test_admin.py` (11 tests): Admin-only `POST /api/events/{id}/add-seats`, strict integer validation, seat increment, 404 handling, `GET /api/admin/events`, `GET /api/admin/bookings`.

---

## 2. Frontend Test Suite (`Vitest` + `React Testing Library`)

- **Command:** `npm test` (`vitest run`, executed in `frontend/`)
- **Result:** **4 test files passed, 8 tests passed** (`6.44s`)

### Coverage by Spec
- `src/tests/AuthPages.test.jsx` (2 tests): Login validation/error/success redirect; registration short-password validation and valid submission.
- `src/tests/EventsAndBooking.test.jsx` (2 tests): Loading state, rendering upcoming events, disabled Book buttons for sold-out and started events, `BookingModal` submission & confirmation, `eventsApi.search` filter integration.
- `src/tests/MyBookingsAndAdmin.test.jsx` (2 tests): Displaying user bookings and cancelling an eligible `CONFIRMED` booking; admin adding seats to an existing event.
- `src/tests/ProtectedAndAdminErrors.test.jsx` (2 tests): `ProtectedRoute` redirects for unauthenticated and non-admin users; admin creating an event and surfacing `409` delete error when bookings exist.

---

## 3. Frontend Production Build (`Vite`)

- **Command:** `npm run build` (executed in `frontend/`)
- **Result:** **Succeeded** (`119 modules transformed`, `dist/index.html`, `dist/assets/index-*.css`, `dist/assets/index-*.js` built in `1.83s`).
