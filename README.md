# EventHub — Event Ticket Booking System

EventHub is a full-stack Event Ticket Booking System built for the **Incubyte TDD Kata** assessment using strict **Red–Green–Refactor** Test-Driven Development across Python/FastAPI, persistent SQLite + SQLAlchemy, and a responsive, accessible React + Tailwind CSS single-page application.

---

## Table of Contents

- [Problem Statement & Objectives](#problem-statement--objectives)
- [Main Features](#main-features)
- [Technology Stack](#technology-stack)
- [System Architecture & Folder Structure](#system-architecture--folder-structure)
- [Database Design](#database-design)
- [API Documentation](#api-documentation)
- [Local Development Setup](#local-development-setup)
- [Running Tests, Coverage & Production Build](#running-tests-coverage--production-build)
- [Final Test Results & Coverage](#final-test-results--coverage)
- [Application Screenshots](#application-screenshots)
- [TDD Methodology & Development History](#tdd-methodology--development-history)
- [Security & Concurrency Handling](#security--concurrency-handling)
- [Known Limitations](#known-limitations)
- [My AI Usage](#my-ai-usage)
- [AI Conversation History & Submission Notes](#ai-conversation-history--submission-notes)

---

## Problem Statement & Objectives

### Problem Statement
Event ticketing systems must keep inventory consistent when multiple attendees compete for limited seats, enforce role-based access control between attendees and administrators, preserve historical financial totals even if event ticket prices later change, and provide an accessible, responsive user interface without client-side authorization bypasses.

### Project Objectives
1. Implement all 11 mandatory REST API endpoints (plus verified identity lookup) backed by file-persistent SQLite storage.
2. Guarantee zero overbooking, atomic seat restoration on cancellation, and lost-update prevention under concurrent requests.
3. Enforce server-side JWT authentication, Argon2id password hashing, database-backed RBAC (`user` vs. `admin`), and strict input validation.
4. Build a modern, responsive, WCAG 2.1 AA–verified React SPA for attendees and administrators.
5. Demonstrate verifiable **Red–Green–Refactor** progression in Git history, test reports, and AI transparency logs.

---

## Main Features

### Attendee Features
- **Account Registration & Sign-In**: Validated sign-up (12–128 char passwords) and credential login with Argon2id verification and signed HS256 JWT sessions.
- **Upcoming Events Dashboard**: Live event catalog showing event code, name, venue, category, UTC date/time, ticket price, available seat badges, and disabled controls for sold-out or already started events.
- **Multi-Criteria Search & Filtering**: Filter upcoming events simultaneously by name, venue, category, inclusive UTC date range, and inclusive ticket price range, with stale overlapping request cancellation (`AbortController`).
- **Ticket Booking**: Modal booking dialog with integer quantity validation, live estimated price calculation, server-authoritative booking confirmation, and automatic capacity sync on `409 Conflict`.
- **My Bookings & Cancellation**: Complete reservation history (both `confirmed` and `cancelled`) retaining original booking prices/timestamps, with owner-only cancellation and automatic seat restoration before event start.

### Administrator Features
- **Trusted Offline Admin Provisioning**: Dedicated local CLI (`python -m app.create_admin`) using masked `getpass` input—never exposed via HTTP routes or self-elevation headers.
- **Admin Console**: Responsive management table/stacked mobile cards with live upcoming capacity metrics.
- **Event Lifecycle CRUD**: Create, edit (with prepopulated modal forms), and delete upcoming events (with `409 Conflict` protection when bookings already reference an event).
- **Atomic Seat Management**: Dedicated `Add Seats` modal (`POST /api/events/:id/add-seats`) allowing positive whole-number capacity increases, including reopening sold-out events.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Backend API** | Python 3.12+ (verified on 3.14.6), FastAPI, Uvicorn, Pydantic v2 (`pydantic-settings`, `email-validator`) |
| **Database & ORM** | File-backed SQLite (`PRAGMA foreign_keys = ON`), SQLAlchemy 2.0 |
| **Authentication & Security** | PyJWT (HS256 JWT), `pwdlib[argon2]` (Argon2id hashing) |
| **Frontend SPA** | React 19, Vite 7, HTML5, CSS3, Tailwind CSS 4 |
| **Backend Testing** | Pytest, pytest-cov, HTTPX |
| **Frontend & E2E Testing** | Vitest, React Testing Library, jsdom, V8 coverage, Playwright, `@axe-core/playwright` |
| **Version Control** | Git (`main` branch) with mandatory AI co-authorship trailers |

---

## System Architecture & Folder Structure

### Architecture Overview

```text
+-------------------------------------------------------------------+
|                     React 19 + Tailwind CSS SPA                   |
|  AuthForm | EventsDashboard | BookingDialog | MyBookings | Admin  |
|        Centralized API Client (src/config/api.js, Bearer JWT)     |
+---------------------------------+---------------------------------+
                                  | HTTP/JSON (CORS restricted)
                                  v
+-------------------------------------------------------------------+
|                        FastAPI Application                        |
|   Routes (/api/auth, /api/events, /api/bookings) + Pydantic v2   |
|   Dependencies (get_current_user, require_admin via SQLite lookup)|
|   Services (registration, login, tokens, events, bookings)        |
+---------------------------------+---------------------------------+
                                  | SQLAlchemy 2.0 Sessions
                                  v
+-------------------------------------------------------------------+
|                   Persistent SQLite Database                      |
|  Tables: users | events | bookings (FK + CHECK constraints)       |
+-------------------------------------------------------------------+
```

### Repository Structure

```text
EventHub-fresh/
|-- backend/
|   |-- app/
|   |   |-- routes/                  # auth.py, events.py, bookings.py
|   |   |-- services/                # registration.py, login.py, tokens.py, events.py, bookings.py
|   |   |-- create_admin.py          # Trusted offline CLI for admin account provisioning
|   |   |-- database.py              # File-backed SQLite engine & transactional session manager
|   |   |-- dependencies.py          # Bearer JWT verification & database role lookup
|   |   |-- event_constraints.py     # Shared decimal/seat capacity bounds
|   |   |-- main.py                  # FastAPI app, lifespan, CORS middleware, safe 422 handler
|   |   |-- models.py                # SQLAlchemy ORM models (User, Event, Booking)
|   |   |-- roles.py                 # Trusted role constants
|   |   `-- schemas.py               # Strict Pydantic v2 request/response schemas
|   |-- tests/
|   |   |-- conftest.py              # Isolated per-test SQLite DB & TestClient fixtures
|   |   |-- unit/                    # Unit & regression test suites
|   |   `-- integration/             # API, security, concurrency & persistence suites
|   |-- .coveragerc
|   |-- .env.example
|   |-- pytest.ini
|   |-- requirements.txt
|   `-- requirements-dev.txt
|-- frontend/
|   |-- e2e/                         # Playwright live E2E, axe-core & responsive viewport specs
|   |-- src/
|   |   |-- components/              # Pages, dialogs, cards, filters & reusable ui/ primitives
|   |   |-- config/                  # Centralized fetch wrapper (api.js)
|   |   |-- hooks/                   # Shared dialog submission hook (useDialogAction.js)
|   |   |-- services/                # authApi.js, eventsApi.js, bookingsApi.js, sessionStorage.js
|   |   |-- utils/                   # Client validation, date formatting & filter helpers
|   |   |-- App.jsx
|   |   `-- index.css
|   |-- tests/                       # Unit, integration & workflow test suites
|   |-- .env.example
|   |-- package.json
|   |-- playwright.config.mjs
|   |-- vite.config.js
|   `-- vitest.config.js
|-- docs/                            # Assessment requirements traceability
|-- prompts/                         # AI conversation history & export status
|-- reports/                         # Phase 1–24 RED/GREEN/REFACTOR & final JUnit/coverage reports
|-- screenshots/                     # Final application documentation screenshots
|-- .gitignore
`-- README.md
```

---

## Database Design

SQLite is enforced strictly as a file-backed database (`:memory:` URLs are rejected by `Database`), with `PRAGMA foreign_keys = ON` and `sqlite_autoincrement = True` so deleted primary keys are never recycled.

### `users`
| Column | Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `INTEGER` | Primary key (`sqlite_autoincrement`) |
| `email` | `VARCHAR(320)` | Unique, normalized lowercase (`casefold()`) |
| `password_hash` | `VARCHAR(255)` | Argon2id salted hash (`pwdlib`) |
| `role` | `VARCHAR(16)` | Default `'user'`; `'admin'` provisioned only via local CLI |

### `events`
| Column | Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `INTEGER` | Primary key (`sqlite_autoincrement`) |
| `event_code` | `VARCHAR` | Unique across all events |
| `name` | `VARCHAR` | Non-blank string |
| `venue` | `VARCHAR` | Non-blank string |
| `category` | `VARCHAR` | Non-blank string (e.g., Concert, Conference, Sports) |
| `date_time` | `DATETIME` | Stored normalized to UTC |
| `ticket_price` | `NUMERIC(12, 2)` | `CHECK (ticket_price >= 0)` |
| `available_seats` | `INTEGER` | `CHECK (available_seats >= 0)` |

### `bookings`
| Column | Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `INTEGER` | Primary key (`sqlite_autoincrement`) |
| `user_id` | `INTEGER` | `FOREIGN KEY (user_id) REFERENCES users(id)` |
| `event_id` | `INTEGER` | `FOREIGN KEY (event_id) REFERENCES events(id)` |
| `tickets` | `INTEGER` | `CHECK (tickets >= 1)` |
| `total_price` | `VARCHAR` | Exact formatted decimal string preserving historical price (`unit_price * tickets`) |
| `booked_at` | `DATETIME` | UTC instant at booking time |
| `status` | `VARCHAR` | `CHECK (status IN ('confirmed', 'cancelled'))` |

---

## API Documentation

All protected endpoints require an `Authorization: Bearer <token>` header validated against a live database user lookup. Requests using invalid, expired, or forged JWTs return `401 Unauthorized`.

### Authentication Endpoints

#### 1. `POST /api/auth/register`
- **Purpose**: Register a new regular attendee account.
- **Auth**: Public | **Admin Required**: No (extra fields / client-supplied `role` rejected with `422`).
- **Request Body**:
  ```json
  { "email": "attendee@example.com", "password": "DemoPassword!2027" }
  ```
- **Responses**:
  - `201 Created`: `{"id": 2, "email": "attendee@example.com", "role": "user"}`
  - `409 Conflict`: `{"detail": "Email is already registered"}`
  - `422 Unprocessable Entity`: Validation failure (passwords never echoed).
- **Business Rules**: Password length `12–128` characters; case-insensitive email uniqueness; stored with Argon2id.

#### 2. `POST /api/auth/login`
- **Purpose**: Authenticate credentials and issue a signed JWT access token.
- **Auth**: Public | **Admin Required**: No
- **Request Body**:
  ```json
  { "email": "attendee@example.com", "password": "DemoPassword!2027" }
  ```
- **Responses**:
  - `200 OK`: `{"id": 2, "email": "attendee@example.com", "role": "user", "access_token": "<jwt>", "token_type": "bearer"}`
  - `401 Unauthorized`: `{"detail": "Invalid email or password"}`
- **Business Rules**: Uses constant-cost dummy Argon2 verification on unknown emails; token contains only `sub`, `iat`, and `exp`.

#### 3. `GET /api/auth/me` *(supporting session-verification endpoint)*
- **Purpose**: Return current verified identity from the database for active bearer token.
- **Auth**: Bearer JWT | **Admin Required**: No
- **Responses**: `200 OK` (`{"id": 2, "email": "...", "role": "user"}`), `401 Unauthorized`, `403 Forbidden` (if persisted role invalid).

---

### Event Endpoints

#### 4. `POST /api/events`
- **Purpose**: Create a new event.
- **Auth**: Bearer JWT | **Admin Required**: **Yes** (`403 Insufficient permissions` for regular users).
- **Request Body**:
  ```json
  {
    "event_code": "SYMP-2027",
    "name": "Starlight Symphony Gala",
    "venue": "Harbor Conservatory",
    "category": "Concert",
    "date_time": "2027-10-18T19:30:00Z",
    "ticket_price": "75.00",
    "available_seats": 40
  }
  ```
- **Responses**:
  - `201 Created`: Created `EventResponse` with server-generated `id`.
  - `409 Conflict`: `{"detail": "Event code is already in use"}`
  - `422 Unprocessable Entity`: Invalid price/seats/blank fields/date-only timestamp.
- **Business Rules**: `ticket_price >= 0`, `available_seats` strict integer in `0..2^63-1`, unique `event_code`, UTC timestamp normalization.

#### 5. `GET /api/events`
- **Purpose**: Retrieve all upcoming events (`date_time > now(UTC)`), including sold-out upcoming events.
- **Auth**: Bearer JWT | **Admin Required**: No
- **Responses**:
  - `200 OK`: JSON array of `EventResponse` objects (empty `[]` if none upcoming).
  - `401 Unauthorized`: Missing or invalid token.

#### 6. `GET /api/events/search`
- **Purpose**: Search/filter upcoming events by optional combined criteria.
- **Auth**: Bearer JWT | **Admin Required**: No
- **Query Parameters** (all optional, combined via `AND`):
  - `name`, `venue`, `category` (case-insensitive substring match via `icontains(..., autoescape=True)`)
  - `start_date`, `end_date` (ISO 8601 UTC bounds, inclusive)
  - `min_price`, `max_price` (non-negative decimals, inclusive)
- **Responses**:
  - `200 OK`: Matching upcoming events (empty `[]` if no matches).
  - `422 Unprocessable Entity`: Reversed bounds (`start_date > end_date` or `min_price > max_price`) or malformed values.

#### 7. `PUT /api/events/{event_id}`
- **Purpose**: Update an existing event's details in a single transactional write.
- **Auth**: Bearer JWT | **Admin Required**: **Yes**
- **Path Parameter**: `event_id` (`1 <= id <= 2^63 - 1`)
- **Request Body**: Same schema as `POST /api/events`.
- **Responses**:
  - `200 OK`: Updated `EventResponse`
  - `404 Not Found`: `{"detail": "Event not found"}`
  - `409 Conflict`: `{"detail": "Event code is already in use"}`
  - `403 Forbidden` / `401 Unauthorized` / `422 Unprocessable Entity`

#### 8. `DELETE /api/events/{event_id}`
- **Purpose**: Delete an existing event atomically.
- **Auth**: Bearer JWT | **Admin Required**: **Yes**
- **Responses**:
  - `204 No Content`: Event deleted.
  - `404 Not Found`: `{"detail": "Event not found"}`
  - `409 Conflict`: `{"detail": "Cannot delete event with existing bookings"}`
  - `403 Forbidden` / `401 Unauthorized`

#### 9. `POST /api/events/{event_id}/add-seats`
- **Purpose**: Atomically increase available seats of an event (including sold-out events).
- **Auth**: Bearer JWT | **Admin Required**: **Yes**
- **Request Body**: `{"seats": 50}` (`seats` strict integer `>= 1`)
- **Responses**:
  - `200 OK`: Updated `EventResponse`
  - `404 Not Found`: `{"detail": "Event not found"}`
  - `403 Forbidden` / `401 Unauthorized` / `422 Unprocessable Entity`
- **Business Rules**: Rejects zero, negative, fractional, string, boolean, and missing values without modifying capacity or existing bookings.

---

### Booking Endpoints

#### 10. `POST /api/events/{event_id}/book`
- **Purpose**: Book whole-number tickets for an upcoming event and atomically decrement `available_seats`.
- **Auth**: Bearer JWT | **Admin Required**: No (user ID taken solely from verified JWT)
- **Request Body**: `{"tickets": 2}` (`tickets` strict integer `>= 1`)
- **Responses**:
  - `201 Created`:
    ```json
    {
      "id": 1,
      "user_id": 2,
      "event_id": 5,
      "tickets": 2,
      "total_price": "150.00",
      "booked_at": "2026-12-12T06:14:00Z",
      "status": "confirmed"
    }
    ```
  - `404 Not Found`: `{"detail": "Event not found"}`
  - `409 Conflict`: `{"detail": "Event started or insufficient seats"}`
  - `401 Unauthorized` / `422 Unprocessable Entity`
- **Business Rules**: Atomic SQL `UPDATE events SET available_seats = available_seats - tickets WHERE id = :id AND date_time > :now AND available_seats >= :tickets RETURNING ticket_price` guarantees zero overbooking and locks historical `total_price`.

#### 11. `GET /api/bookings/me`
- **Purpose**: List all bookings belonging to the authenticated caller (newest first), including nested current event snapshot and preserved original `total_price`.
- **Auth**: Bearer JWT | **Admin Required**: No
- **Responses**: `200 OK` (JSON list of `BookingHistoryItem`), `401 Unauthorized`.

#### 12. `POST /api/bookings/{booking_id}/cancel`
- **Purpose**: Cancel the caller's own confirmed booking before the event starts and atomically restore booked seats.
- **Auth**: Bearer JWT (booking owner only; no admin override)
- **Request Body**: None
- **Responses**:
  - `200 OK`: Updated `BookingResponse` with `"status": "cancelled"` and unchanged `total_price` / `booked_at`.
  - `404 Not Found`: `{"detail": "Booking not found"}` (returned consistently for nonexistent IDs or another user's bookings to prevent IDOR enumeration).
  - `409 Conflict`: `{"detail": "Booking is already cancelled"}` or `{"detail": "Event has started or seats cannot be restored"}`
  - `401 Unauthorized` / `422 Unprocessable Entity`

---

## Local Development Setup

**Prerequisites**:
- Python 3.12 or newer
- Node.js 22.12 or newer + npm
- Git

### 1. Environment Configuration

Copy the tracked `.env.example` templates and configure local-only `.env` files (both `.env` files are git-ignored):

```powershell
# Backend configuration (from D:\EventHub-fresh)
Copy-Item backend\.env.example backend\.env

# Generate a strong random 64-hex-char JWT secret locally (never commit .env)
$secret = [Convert]::ToHexString([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
@"
DATABASE_URL=sqlite:///./data/eventhub.db
JWT_SECRET_KEY=$secret
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30
"@ | Set-Content -Encoding UTF8 backend\.env

# Frontend configuration
Copy-Item frontend\.env.example frontend\.env
```

Environment variables reference:
- `DATABASE_URL`: File-backed SQLite path (`sqlite:///./data/eventhub.db` default).
- `JWT_SECRET_KEY`: Mandatory nonblank secret of at least 32 UTF-8 bytes (startup fails closed if missing/weak).
- `JWT_ALGORITHM`: Must be `HS256`.
- `ACCESS_TOKEN_EXPIRE_MINUTES`: Positive integer token lifetime (default `30`).
- `VITE_API_BASE_URL`: Frontend API origin (default `http://127.0.0.1:8000`).

### 2. Backend Setup, Database Initialization & Admin Provisioning

Open Terminal 1 from `backend/`:

```powershell
Set-Location -LiteralPath 'D:\EventHub-fresh\backend'
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
```

Database tables (`users`, `events`, `bookings`) are created automatically via SQLAlchemy `Base.metadata.create_all(...)` on FastAPI startup and inside `app.create_admin`. Provision an administrator securely from the trusted local terminal inside `backend/` (loads `DATABASE_URL` from `backend/.env` when present without overriding explicit environment variables, prompts for email if omitted, hashes passwords with Argon2id, prevents duplicate emails, and preserves all existing users, events, and bookings):

```powershell
Set-Location -LiteralPath 'D:\EventHub-fresh\backend'
.\.venv\Scripts\python.exe -m app.create_admin
```

*(You can optionally pass the admin email directly as `.\.venv\Scripts\python.exe -m app.create_admin admin@example.com`; passwords are always requested interactively with echo disabled via `getpass` and must be `12–128` characters.)*

Start the FastAPI backend server (passing `--env-file .env` loads `JWT_SECRET_KEY` and `DATABASE_URL`):

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --env-file .env --reload --host 127.0.0.1 --port 8000
```

Interactive OpenAPI docs are available at <http://127.0.0.1:8000/docs>.

### 3. Frontend Setup & Running the Application

Open Terminal 2 from `frontend/`:

```powershell
Set-Location -LiteralPath 'D:\EventHub-fresh\frontend'
npm install
npm run dev
```

*(Note: If you also want to regenerate/consume a committed lockfile cleanly, `npm ci` works whenever `package-lock.json` is present.)*

Open <http://127.0.0.1:5173> in your browser. Regular attendees can register via `/register` and land on `/events` after signing in (`Events` and `My Bookings` tabs only); administrators provisioned via `app.create_admin` sign in at `/login` and are automatically redirected to `/admin` (Admin Console), with navbar access to `/events`, `/bookings`, and `/admin`.

### 4. Quick Launch Both Servers on Windows

Once `backend\.env`, `backend\.venv`, and `frontend\node_modules` are configured, you can start both the FastAPI backend (`127.0.0.1:8000`) and Vite frontend (`127.0.0.1:5173`) in separate terminal windows by double-clicking [`start-eventhub.bat`](start-eventhub.bat) or running:

```powershell
.\start-eventhub.bat
```

---

## Running Tests, Coverage & Production Build

All test suites use isolated temporary SQLite databases and test secrets—never the local `backend/data/eventhub.db` database.

### Backend Suite (`backend/`)
```powershell
Set-Location -LiteralPath 'D:\EventHub-fresh\backend'
.\.venv\Scripts\python.exe -m pytest --cov=app --cov-report=term-missing --junitxml=coverage/junit.xml
```

### Frontend Unit, Integration & V8 Coverage + Production Build (`frontend/`)
```powershell
Set-Location -LiteralPath 'D:\EventHub-fresh\frontend'
npm run test:coverage
npm run build
```

### Full-Stack End-to-End, Accessibility & Responsive Audits (`frontend/`)
*(Requires Playwright Chrome browser installed locally via `npx playwright install chrome` if not already available on the host)*:
```powershell
Set-Location -LiteralPath 'D:\EventHub-fresh\frontend'
.\node_modules\.bin\playwright.cmd test
```

---

## Final Test Results & Coverage

Measured in Phase 24.1 on the current codebase (see Phase 24 consolidated report in [`final-test-report.md`](reports/final-test-report.md) and Phase 24.1 verification in [`phase-24-1-admin-setup.md`](reports/phase-24-1-admin-setup.md)):

| Suite | Executed | Passed | Failed | Skipped | Coverage / Audit Result |
| --- | --- | --- | --- | --- | --- |
| **Backend (Pytest)** | 393 | 393 | 0 | 0 | **100%** statements (`585/585`), **100%** branches (`74/74`) |
| **Frontend (Vitest + RTL)** | 94 (14 files) | 94 | 0 | 0 | **99.24%** statements (`789/795`), **92.83%** branches (`583/628`), **99.45%** functions (`184/185`), **99.23%** lines (`774/780`) |
| **E2E, Axe-core & Responsive (Playwright)** | 6 (2 specs) | 6 | 0 | 0 | **0** WCAG 2.1 AA axe violations, **0** viewport horizontal overflows |
| **Combined Total** | **493** | **493** | **0** | **0** | **Production build**: `62` modules built in `1.37s` (`286.92 kB` JS / `84.08 kB` gzip; `39.40 kB` CSS / `7.24 kB` gzip) |

Machine-readable artifacts archived in [`reports/`](reports/):
- [reports/final-test-report.md](reports/final-test-report.md)
- [reports/final-backend-junit.xml](reports/final-backend-junit.xml) & [reports/final-backend-coverage.xml](reports/final-backend-coverage.xml)
- [reports/final-frontend-junit.xml](reports/final-frontend-junit.xml) & [reports/final-frontend-coverage-summary.json](reports/final-frontend-coverage-summary.json)
- [reports/final-e2e-junit.xml](reports/final-e2e-junit.xml)

---

## Application Screenshots

All screenshots below were captured from the live Vite frontend + FastAPI backend + isolated SQLite database (see full gallery index in [`screenshots/README.md`](screenshots/README.md)).

### Authentication (Login & Registration)
| Login Page | Registration Page |
| --- | --- |
| ![Login Page](screenshots/01-login-desktop.png) | ![Registration Page](screenshots/02-register-desktop.png) |

### Event Discovery, Search & Ticket Booking
| Upcoming Events Dashboard | Search & Filtering |
| --- | --- |
| ![Events Dashboard](screenshots/03-events-dashboard-desktop.png) | ![Event Search and Filtering](screenshots/04-events-search-filter-desktop.png) |

| Ticket Booking Dialog | Booking Confirmation & Updated Seats |
| --- | --- |
| ![Booking Dialog](screenshots/05-booking-dialog-desktop.png) | ![Booking Confirmation](screenshots/06-booking-confirmation-desktop.png) |

### Attendee Bookings & Cancellation
| My Bookings History | Cancel Confirmation Dialog | Cancelled Booking State |
| --- | --- | --- |
| ![My Bookings](screenshots/07-my-bookings-desktop.png) | ![Cancel Booking Dialog](screenshots/08-booking-cancel-dialog-desktop.png) | ![Cancelled State](screenshots/09-booking-cancelled-desktop.png) |

### Admin Event & Seat Management
| Admin Dashboard | Create Event Form |
| --- | --- |
| ![Admin Dashboard](screenshots/10-admin-dashboard-desktop.png) | ![Create Event Form](screenshots/11-admin-create-event-desktop.png) |

| Edit Event Form | Add Seats Dialog |
| --- | --- |
| ![Edit Event Form](screenshots/12-admin-edit-event-desktop.png) | ![Add Seats Dialog](screenshots/13-admin-add-seats-desktop.png) |

### Mobile Responsive Layouts (`390x844`)
| Mobile Login | Mobile Events Dashboard | Mobile Admin Console |
| --- | --- | --- |
| ![Mobile Login](screenshots/14-login-mobile.png) | ![Mobile Events](screenshots/15-events-mobile.png) | ![Mobile Admin](screenshots/16-admin-mobile.png) |

---

## TDD Methodology & Development History

Every backend and frontend feature followed strict **Red -> Green -> Refactor**:
1. **RED**: Write failing unit/integration/UI tests specifying contract and edge cases, confirm failure reason against unchanged app code, save report, commit (`test(...): ...`).
2. **GREEN**: Write minimal code to pass all existing + new tests without weakening tests, archive test/coverage XMLs, commit (`feat(...): ...` / `fix(...): ...`).
3. **REFACTOR**: Extract shared helpers/components, add boundary regression tests, re-verify full suite, commit (`refactor(...): ...` / `test(...): ...`).

### Complete Phase-Wise Git & Report Index

| Phase | Scope | RED Commit | GREEN Commit | REFACTOR Commit | Reports |
| --- | --- | --- | --- | --- | --- |
| **1–2** | Project setup & test infrastructure | `0debed2` *(chore setup)* | — | — | [`phase-01-setup.md`](reports/phase-01-setup.md), [`phase-02-setup.md`](reports/phase-02-setup.md) |
| **3** | SQLite persistence & transactions | `ac5a8fe` | `a1012dd` | `21bd1db` | [`phase-03-red.md`](reports/phase-03-red.md) / [`green`](reports/phase-03-green.md) / [`refactor`](reports/phase-03-refactor.md) |
| **4** | User registration & Argon2id | `0974b2d` | `8e14613` | `9928afa` | [`phase-04-red.md`](reports/phase-04-red.md) / [`green`](reports/phase-04-green.md) / [`refactor`](reports/phase-04-refactor.md) |
| **5** | User login verification | `0c3c8b1` | `7eaf0f7` | `23f5df3` | [`phase-05-red.md`](reports/phase-05-red.md) / [`green`](reports/phase-05-green.md) / [`refactor`](reports/phase-05-refactor.md) |
| **6** | JWT auth & `/api/auth/me` | `ec6ec11` | `12ec019` | `da1ad21` | [`phase-06-red.md`](reports/phase-06-red.md) / [`green`](reports/phase-06-green.md) / [`refactor`](reports/phase-06-refactor.md) |
| **7** | RBAC & CLI admin provisioning | `b6b5a7e`, `4345add` | `764043b` | `76dc8c5` | [`phase-07-red.md`](reports/phase-07-red.md) / [`green`](reports/phase-07-green.md) / [`refactor`](reports/phase-07-refactor.md) |
| **8** | Admin event creation | `76b117c` | `7fb17f2` | `2e8fd5a` | [`phase-08-red.md`](reports/phase-08-red.md) / [`green`](reports/phase-08-green.md) / [`refactor`](reports/phase-08-refactor.md) |
| **9** | Upcoming event listing | `dbc147c` | `6cfe837` | `cd40013` | [`phase-09-red.md`](reports/phase-09-red.md) / [`green`](reports/phase-09-green.md) / [`refactor`](reports/phase-09-refactor.md) |
| **10** | Event search & combined filters | `c1dad9b` | `9b007ec` | `57a59dd` | [`phase-10-red.md`](reports/phase-10-red.md) / [`green`](reports/phase-10-green.md) / [`refactor`](reports/phase-10-refactor.md) |
| **11** | Admin event updating | `bae03ba` | `d5d6e52` | `0ae5a89` | [`phase-11-red.md`](reports/phase-11-red.md) / [`green`](reports/phase-11-green.md) / [`refactor`](reports/phase-11-refactor.md) |
| **12** | Admin event deletion | `c163972` | `a5b4076` | `aac54a6` | [`phase-12-red.md`](reports/phase-12-red.md) / [`green`](reports/phase-12-green.md) / [`refactor`](reports/phase-12-refactor.md) |
| **13** | Ticket booking & concurrency | `3a71143` | `c289a06` | `629cf1b` | [`phase-13-red.md`](reports/phase-13-red.md) / [`green`](reports/phase-13-green.md) / [`refactor`](reports/phase-13-refactor.md) |
| **14** | User booking history | `12bd9ed` | `58f324b` | `e6e408f` | [`phase-14-red.md`](reports/phase-14-red.md) / [`green`](reports/phase-14-green.md) / [`refactor`](reports/phase-14-refactor.md) |
| **15** | Booking cancellation & restoration | `2e8cd4c` | `31a0629` | `b8368d2` | [`phase-15-red.md`](reports/phase-15-red.md) / [`green`](reports/phase-15-green.md) / [`refactor`](reports/phase-15-refactor.md) |
| **16** | Admin seat management (`add-seats`) | `c54771f` | `910b2a7` | `4ef4aa6` | [`phase-16-red.md`](reports/phase-16-red.md) / [`green`](reports/phase-16-green.md) / [`refactor`](reports/phase-16-refactor.md) |
| **17** | Frontend authentication & RBAC | `a1bf402` | `3349b1b` | `0268f20` | [`phase-17-red.md`](reports/phase-17-red.md) / [`green`](reports/phase-17-green.md) / [`refactor`](reports/phase-17-refactor.md) |
| **18** | Frontend event dashboard & filters | `1eed200` | `4da9c21` | `10fc71f` | [`phase-18-red.md`](reports/phase-18-red.md) / [`green`](reports/phase-18-green.md) / [`refactor`](reports/phase-18-refactor.md) |
| **19** | Frontend ticket booking dialog | `8d63a57` | `56acd35` | `baa03b7` | [`phase-19-red.md`](reports/phase-19-red.md) / [`green`](reports/phase-19-green.md) / [`refactor`](reports/phase-19-refactor.md) |
| **20** | Frontend My Bookings & cancel flow | `e4760d1` | `b72113d` | `2feae43` | [`phase-20-red.md`](reports/phase-20-red.md) / [`green`](reports/phase-20-green.md) / [`refactor`](reports/phase-20-refactor.md) |
| **21** | Frontend admin dashboard & seats UI | `21b2f36` | `527f6c3` | `ad707dd` | [`phase-21-red.md`](reports/phase-21-red.md) / [`green`](reports/phase-21-green.md) / [`refactor`](reports/phase-21-refactor.md) |
| **22** | System integration, security, concurrency & Playwright E2E | `079cead` | `af6b748` | `ea8f966` | [`phase-22-red.md`](reports/phase-22-red.md) / [`green`](reports/phase-22-green.md) / [`refactor`](reports/phase-22-refactor.md) |
| **23** | UI/UX, WCAG a11y & responsive polish | `1daa3be` | `ca9d78e` | `c3298c8` | [`phase-23-red.md`](reports/phase-23-red.md) / [`green`](reports/phase-23-green.md) / [`refactor`](reports/phase-23-refactor.md) |
| **24** | Final docs, screenshots, reports & audit | — | — | *(Phase 24 commit pending)* | [`final-test-report.md`](reports/final-test-report.md), [`phase-24-compliance-checklist.md`](reports/phase-24-compliance-checklist.md), [`phase-24-documentation.md`](reports/phase-24-documentation.md) |
| **24.1** | Secure admin setup CLI (`app.create_admin`) & admin post-login `/admin` redirect | *(RED JUnit)* | *(GREEN JUnit)* | *(Phase 24.1 commit pending)* | [`phase-24-1-admin-setup.md`](reports/phase-24-1-admin-setup.md) |

---

## Security & Concurrency Handling

- **Credential & Token Security**: Passwords hashed via Argon2id (`pwdlib`), constant-cost verification against a dummy hash for unknown accounts, custom `RequestValidationError` handler preventing password echo in HTTP 422 errors, HMAC-SHA256 JWT validation requiring `sub`/`iat`/`exp` and database existence/role checks on every request.
- **No Privilege Escalation**: Extra fields forbidden (`extra="forbid"`) on registration, login, and event write payloads; role headers/claims ignored in favor of SQLite `User.role`.
- **SQL Injection & XSS Resistance**: SQLAlchemy parameterized queries and escaped `icontains(..., autoescape=True)` filters; React automatic text escaping on all rendered event/booking fields.
- **IDOR Prevention**: Booking history and cancellations scope strictly to `Booking.user_id == caller.id`; unauthorized/foreign booking IDs return identical `404 Booking not found`.
- **Transactional Atomicity**: Booking seat deduction, admin seat additions, and owner cancellations use atomic SQL conditional `UPDATE ... RETURNING` inside `database.session()` transactions that commit cleanly or roll back completely—verified under multi-threaded SQLite contention tests.

---

## Known Limitations

1. **Single-Node SQLite Locking**: File-backed SQLite handles atomic local transactions cleanly under single-server deployments, whereas horizontal multi-process scaling would require migrating `DATABASE_URL` to a client/server RDBMS (e.g., PostgreSQL) and generalizing SQLite constraint error code checks.
2. **Assistive Technology Coverage Scope**: Automated `@axe-core/playwright` and JSDOM keyboard tests verify DOM accessibility, focus trapping, contrast ratios, and `prefers-reduced-motion`, but manual screen-reader walkthroughs (NVDA/VoiceOver) were not executed.
3. **AI conversation archive** is a pending submission requirement. Original ChatGPT and Codex exports are missing, and completeness of the Antigravity snapshot is unconfirmed. See the [archive inventory](prompts/README.md).

---

## My AI Usage

### Tools Used
1. **ChatGPT**: Used for initial assessment specification analysis, architecture planning, phase roadmap breakdown, and TDD prompt preparation.
2. **ChatGPT Codex**: Used across **Phases 1-15** to scaffold the repository, configure Pytest/Vitest infrastructure, and drive backend TDD cycles from SQLite persistence through booking cancellation. Codex also ran the Phase 25 verification and organized the archive inventory. The verified history through `a64d86e` contains `41` commits with `Co-authored-by: ChatGPT <AI@users.noreply.github.com>`.
3. **Gemini in Antigravity**: Used from **Phase 16–24** after switching tools when the Codex usage limit was reached—covering backend admin seat management (`add-seats`), the complete React + Tailwind CSS SPA (authentication, dashboard/search, booking, My Bookings/cancellation, admin console), system/security/concurrency/Playwright E2E suites, WCAG/responsive polish, live screenshots, and final documentation (`24` committed Git revisions through `c3298c8` plus Phase 24 documentation, all attributed with `Co-authored-by: Gemini (Antigravity) <AI@users.noreply.github.com>`).

### How AI Output Was Reviewed & Verified
- Every backend and frontend feature started with explicit **RED** test suites written and executed before production implementation, verifying that tests failed for the expected contract reason (missing route/component) rather than setup errors.
- Generated code was reviewed line-by-line for SOLID structure, SQLite transactional safety (`UPDATE ... RETURNING`), security boundaries (password masking, JWT `sub`/role DB lookup, IDOR protection, XSS/SQLi safety), UI accessibility (`axe-core`, focus traps, keyboard navigation), and bundle bloat.
- During Phase 22 system integration testing, real cross-origin Vite -> FastAPI requests uncovered missing FastAPI `CORSMiddleware` and unhandled FK `IntegrityError` (`500` instead of `409`) when deleting booked events—both caught by genuine failing integration tests and resolved cleanly under TDD.
- Every number, coverage metric, and test status reported in `reports/` comes directly from observed `pytest`, `vitest`, `vite build`, and `playwright` runs rather than estimates.

### Reflection on AI-Assisted Development
Pairing structured Red–Green–Refactor TDD gates with AI coding agents significantly accelerated boilerplate setup, edge-case test breadth (such as multi-threaded concurrency tests and WCAG axe-core viewport checks), and component extraction during refactoring. At the same time, strict human oversight and automated verification remained essential: running real browser E2E tests against live FastAPI + SQLite surfaced integration details (CORS preflight headers, foreign-key conflict codes, mobile table overflow) that isolated mocks alone would not have caught. Treating AI output as draft code verified by real test execution kept velocity high without sacrificing correctness or auditability.

---

## AI Conversation History & Submission Notes

- The [archive inventory](prompts/README.md) lists the original files and missing sessions. The Antigravity snapshot is in `prompts/antigravity/`. Add the original ChatGPT and Codex exports to `prompts/chatgpt/` and `prompts/codex/` before submission.
- **Submission is on hold** until the archive is complete and verified. See the [Phase 25 final audit](reports/phase-25-final-audit.md) and [current test results](reports/final-test-report.md).
- **Compliance & Hygiene**: See [Phase 24 Compliance Checklist](reports/phase-24-compliance-checklist.md) and [Assessment Requirements](docs/assessment-requirements.md).
- **Submitting via Git Bundle**:
  1. Ensure every modified/new file—including `prompts/` exports and Phase 24 commits—is committed cleanly on `main`.
  2. Run `git bundle create <your-full-name>.bundle --all` from `D:\EventHub-fresh`.
  3. Verify cleanly with `git bundle verify <your-full-name>.bundle`.
