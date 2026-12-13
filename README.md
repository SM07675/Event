<div align="center">

# EventHub

**Discover live events, reserve tickets with atomic seat locking, and manage venue capacity.**

React 19 · FastAPI · SQLAlchemy 2 · PostgreSQL & SQLite · Tailwind CSS 4 · Playwright + axe-core

[**Live App (`https://event-coral-gamma.vercel.app/`)**](https://event-coral-gamma.vercel.app/) · [API OpenAPI](https://project-lh93z.vercel.app/openapi.json)

[Live Showcase](#visual-showcase) · [Architecture & Database](#architecture--database) · [API Reference](#api-reference) · [Quick Start](#quick-start) · [Testing](#testing) · [Deployment](#deployment) · [Troubleshooting](#troubleshooting)

</div>

---

[![EventHub Light Sky Blue Liquid Glass Discovery Hero](screenshots/00-home-discovery-desktop.png)](https://event-coral-gamma.vercel.app/)

EventHub is a full-stack live event discovery and ticket reservation platform built with strict test-driven development and security-by-design practices. Attendees browse and filter upcoming events, reserve multiple seats through a **Light Sky Blue Apple Liquid Glass** interface, inspect immutable booking receipts, and cancel reservations prior to start time. Administrators manage event schedules, pricing, and live inventory from a dedicated console. Under concurrent load, single-statement conditional SQL updates (`UPDATE ... WHERE ... RETURNING`) guarantee zero overselling and idempotent cancellations.

> **Live Vercel Production**
> - **Frontend UI:** https://event-coral-gamma.vercel.app/
> - **Backend OpenAPI:** https://project-lh93z.vercel.app/openapi.json
> *(Both projects use team Vercel Authentication on `.vercel.app` subdomains when Deployment Protection is enabled.)*

## Verification Summary

| Suite | Scope | Verified Result | Historical Baseline & Reports |
| --- | --- | --- | --- |
| **Backend · Pytest** | Unit, security, concurrency, integration & PostgreSQL/SQLite persistence | **397 passed** (0 failed) | [`reports/redesign-backend-junit.xml`](reports/redesign-backend-junit.xml) · [100% coverage](reports/redesign-backend-coverage.xml) |
| **Frontend · Vitest & RTL** | Auth, validation, formatting, dashboard filters, dialogs & API client | **103 passed** across 16 files | [`reports/redesign-frontend-junit.xml`](reports/redesign-frontend-junit.xml) · [99.23% line coverage](reports/redesign-frontend-coverage.json) |
| **E2E · Playwright + axe-core** | Live FastAPI + React flows, keyboard focus trap, WCAG 2.1 AA, responsive (320px–1440px) | **12 passed** (0 violations) | [`reports/redesign-e2e-junit.xml`](reports/redesign-e2e-junit.xml) · [`reports/redesign-review.md`](reports/redesign-review.md) |

**512 automated tests passed** · 0 failed · 0 skipped · Production Vite build (`npm run build`) verified

---

## Visual Showcase

EventHub uses a **Light Sky Blue Apple Liquid Glass** design system (`#eef8ff` → `#cceafe` layered backdrop, specular overhead rim highlights, frosted `backdrop-filter` capsules, perforated physical ticket cards with SVG barcodes, and high-contrast cerulean action pills).

| Upcoming Events & Filters | Ticket Booking Modal |
| :---: | :---: |
| [![Upcoming events with search, UTC date/price filters and perforated ticket cards](screenshots/03-events-dashboard-desktop.png)](screenshots/03-events-dashboard-desktop.png) | [![Clean sky-glass booking dialog with real-time total and zero overflow](screenshots/05-booking-dialog-desktop.png)](screenshots/05-booking-dialog-desktop.png) |

| My Bookings & Receipt Pass | Admin Inventory Console |
| :---: | :---: |
| [![Booking history pass retaining original purchase total](screenshots/07-my-bookings-desktop.png)](screenshots/07-my-bookings-desktop.png) | [![Admin console with live capacity metrics and row actions](screenshots/10-admin-dashboard-desktop.png)](screenshots/10-admin-dashboard-desktop.png) |

<details>
<summary><strong>Open complete screen gallery (Login, Registration, Cancel Flow, Admin Modals, Tablet &amp; Mobile)</strong> — see also <a href="screenshots/README.md">screenshots/README.md</a></summary>

| Sign in | Create an account |
| :---: | :---: |
| ![Sign-in form](screenshots/01-login-desktop.png) | ![Registration form](screenshots/02-register-desktop.png) |

| Search & filter results | Booking confirmation |
| :---: | :---: |
| ![Filtered event catalog](screenshots/04-events-search-filter-desktop.png) | ![Booking confirmation banner and updated seat count](screenshots/06-booking-confirmation-desktop.png) |

| Confirm cancellation | Cancelled booking pass |
| :---: | :---: |
| ![Cancellation confirmation dialog](screenshots/08-booking-cancel-dialog-desktop.png) | ![Cancelled booking retained in history](screenshots/09-booking-cancelled-desktop.png) |

| Create event | Edit event | Add seats |
| :---: | :---: | :---: |
| ![Create event dialog](screenshots/11-admin-create-event-desktop.png) | ![Edit event dialog](screenshots/12-admin-edit-event-desktop.png) | ![Add seats dialog](screenshots/13-admin-add-seats-desktop.png) |

| Mobile login (`390x844`) | Mobile events (`390x844`) | Mobile admin (`390x844`) |
| :---: | :---: | :---: |
| ![Mobile login](screenshots/14-login-mobile.png) | ![Mobile events](screenshots/15-events-mobile.png) | ![Mobile admin](screenshots/16-admin-mobile.png) |

![Tablet two-column event grid (768x1024)](screenshots/17-events-tablet.png)

</details>

---

## Architecture & Database

### 1. System & Request Architecture

Every HTTP request flows through strict input validation, stateless token verification backed by live database role lookups, and single-transaction service boundaries.

```mermaid
flowchart LR
    subgraph Client["Frontend SPA (React 19 · Vite · Tailwind CSS 4)"]
        UI["Liquid Glass UI & Views"] --> ClientAPI["apiRequest() + JWT Bearer Storage"]
    end

    subgraph FastAPI["Backend API (FastAPI · Pydantic v2 · PyJWT · pwdlib)"]
        CORS["CORSMiddleware + 422 Input Sanitizer"] --> Routers["Routers: auth · events · bookings"]
        Routers -->|Public| AuthSvc["Registration & Login Services (Argon2id)"]
        Routers -->|Protected| Deps["get_current_user() / require_admin()"]
        Deps -->|Verified DB Identity| DomainSvc["Events & Bookings Services"]
    end

    subgraph Persistence["Storage Layer (SQLAlchemy 2 · Dual Engine)"]
        SessionMgr["Database.session() Context Manager"]
        SessionMgr -->|Local Dev| SQLite[("File-backed SQLite + PRAGMA foreign_keys=ON")]
        SessionMgr -->|Vercel Prod| Postgres[("PostgreSQL + psycopg pool_pre_ping + pg_advisory_xact_lock")]
    end

    ClientAPI -->|"HTTPS JSON + Bearer JWT"| CORS
    AuthSvc --> SessionMgr
    DomainSvc --> SessionMgr
```

### 2. Backend Internals & Security Design

| Layer | Module(s) | Working Mechanism |
| --- | --- | --- |
| **App Lifespan & Middleware** | [`backend/app/main.py`](backend/app/main.py)<br>[`backend/main.py`](backend/main.py) | `lifespan` validates `JWTSettings.from_environment()` and calls `database.initialize()` on boot, disposing pooled connections on exit. `CORSMiddleware` restricts methods to `GET, POST, PUT, DELETE, OPTIONS` and headers to `Authorization, Content-Type`. Custom `RequestValidationError` handler strips raw input payloads so passwords never echo in `422` errors. |
| **Token & Role Guard** | [`backend/app/dependencies.py`](backend/app/dependencies.py)<br>[`backend/app/services/tokens.py`](backend/app/services/tokens.py)<br>[`backend/app/roles.py`](backend/app/roles.py) | JWTs use `HS256` with `JWT_SECRET_KEY` (>= 32 UTF-8 bytes) and require integer `sub`, `iat`, and `exp` claims. Instead of trusting roles embedded in tokens, `get_current_user()` queries `users` (`id, email, role`) on every request and fails closed (`403`) via `is_valid_role()`. `require_admin()` enforces `"admin"` role. |
| **Registration & Login** | [`backend/app/services/registration.py`](backend/app/services/registration.py)<br>[`backend/app/services/login.py`](backend/app/services/login.py) | Emails are normalized with `.casefold()` and passwords hashed with `pwdlib` (Argon2id recommended). `RegistrationRequest` sets `ConfigDict(extra="forbid")` to reject client-supplied `role` overrides; public registration always assigns `"user"`. `authenticate_user()` verifies against a precomputed `_dummy_password_hash` when an email is absent to neutralize timing side channels. |
| **Offline Admin Provisioning** | [`backend/app/create_admin.py`](backend/app/create_admin.py) | Trusted local CLI (`python -m app.create_admin`) prompts invisibly via `getpass` (failing closed if no TTY/echo protection is available). Refuses to overwrite or elevate an existing account (`DuplicateEmailError`). |
| **Schema Validation & Bounds** | [`backend/app/schemas.py`](backend/app/schemas.py)<br>[`backend/app/event_constraints.py`](backend/app/event_constraints.py) | `EventFields` enforces non-blank trimmed strings, ISO-8601 date+time normalized to UTC, `ticket_price >= 0` (`Numeric(12, 2)`), and `available_seats` within `0..2^63-1`. Search filters validate inclusive bounds (`start_date <= end_date`, `min_price <= max_price`) and use escaped case-insensitive `icontains`. |

### 3. Database Working Architecture & Schema

[`backend/app/database.py`](backend/app/database.py) isolates persistence behind the `Database` class so local development and serverless production share identical SQLAlchemy Core/ORM semantics:

- **Engine Selection & Safety Guards:**
  - **Local Development (`sqlite`):** Requires a file-backed database URL (explicitly rejects `:memory:`), creates missing parent folders, and binds a `connect` hook executing `PRAGMA foreign_keys = ON` on every connection so foreign-key integrity is always enforced.
  - **Hosted Production (`VERCEL=1`):** Rejects SQLite and requires a PostgreSQL URL (`postgresql+psycopg` driver with `pool_pre_ping=True` for serverless connection health).
  - **Concurrent Cold-Start Serialization:** During `Database.initialize()`, PostgreSQL acquires a transaction-scoped advisory lock (`SELECT pg_advisory_xact_lock(8020375510)`) before running `Base.metadata.create_all(connection)` so simultaneous Vercel function cold starts never collide on DDL.
- **Transactional Boundaries:** Every `with database.session() as session:` block wraps work inside `self._sessions.begin()`, automatically committing on normal exit and rolling back on any exception.

```mermaid
erDiagram
    USERS ||--o{ BOOKINGS : places
    EVENTS ||--o{ BOOKINGS : receives

    USERS {
        int id PK "sqlite_autoincrement"
        varchar_320 email UK "normalized casefold"
        varchar_255 password_hash "Argon2id hash"
        varchar_16 role "user | admin"
    }

    EVENTS {
        int id PK "sqlite_autoincrement"
        string event_code UK "unique code"
        string name
        string venue
        string category
        datetime date_time "UTC wall-clock"
        numeric_12_2 ticket_price "CHECK >= 0"
        bigint available_seats "CHECK >= 0"
    }

    BOOKINGS {
        int id PK "sqlite_autoincrement"
        int user_id FK "REFERENCES users.id"
        int event_id FK "REFERENCES events.id"
        bigint tickets "CHECK >= 1"
        string total_price "exact Decimal text"
        datetime booked_at "UTC timestamp"
        string status "CHECK confirmed | cancelled"
    }
```

#### Critical Database Invariants

1. **Identity Monotonicity (`sqlite_autoincrement: True`):** Deleted user IDs are never reassigned, ensuring an old JWT `sub` can never silently match a newly registered user.
2. **Exact Monetary Precision (`total_price` as `String`):** SQLite's numeric affinity converts large numbers to 64-bit floats, risking rounding errors at extreme seat counts. [`book_tickets()`](backend/app/services/bookings.py) computes `unit_price * tickets` under `decimal.localcontext(prec=TICKET_PRICE_PRECISION + 19)` (`31` digits) and stores the exact decimal string as a historical receipt immune to later event price edits.
3. **Referential History Protection:** Foreign keys (`bookings.event_id -> events.id`) block `DELETE /api/events/{event_id}` whenever any booking—confirmed or cancelled—references that event, surfacing `IntegrityError` cleanly as HTTP `409 Conflict`.
4. **UTC Wall-Clock Consistency:** Incoming timestamps are normalized to UTC and stripped of `tzinfo` for uniform SQLite/PostgreSQL comparisons (`Event.date_time > cutoff`), while API response serializers restore `timezone.utc`.

### 4. Concurrency Control & Atomic Transaction Workflows

EventHub avoids check-then-act race conditions by fusing preconditions directly into conditional `UPDATE ... RETURNING` SQL statements inside [`backend/app/services/bookings.py`](backend/app/services/bookings.py):

```mermaid
sequenceDiagram
    autonumber
    actor UserA as Attendee A (1 seat left)
    actor UserB as Attendee B (concurrent)
    participant API as FastAPI /book
    participant DB as SQLite / PostgreSQL

    par Concurrent last-seat reservation
        UserA->>API: POST /api/events/1/book {"tickets": 1}
        UserB->>API: POST /api/events/1/book {"tickets": 1}
    end

    API->>DB: UPDATE events SET available_seats = available_seats - 1<br/>WHERE id=1 AND date_time > :now AND available_seats >= 1<br/>RETURNING ticket_price
    DB-->>API: Row matched -> returns ticket_price (lock held)
    API->>DB: INSERT INTO bookings (..., total_price, status='confirmed') + COMMIT
    API-->>UserA: 201 Created (Confirmed Booking)

    API->>DB: UPDATE events ... WHERE available_seats >= 1 RETURNING ticket_price
    DB-->>API: 0 rows matched (available_seats is now 0)
    API->>DB: SELECT id FROM events WHERE id=1 (exists)
    API-->>UserB: 409 Conflict ("Event started or insufficient seats")
```

- **Idempotent Owner Cancellation (`POST /api/bookings/{booking_id}/cancel`):**
  1. Executes `UPDATE bookings SET status = 'cancelled' WHERE id = :id AND user_id = :uid AND status = 'confirmed' RETURNING *`.
  2. If 0 rows update, checks ownership to return `404` (missing or owned by another user) vs `409` (already cancelled).
  3. Within the **same transaction**, executes `UPDATE events SET available_seats = available_seats + :tickets WHERE id = :event_id AND date_time > :now AND available_seats <= MAX_AVAILABLE_SEATS - :tickets RETURNING id`. If the event already started or capacity would overflow `2^63-1`, raises `BookingCancellationConflict` (`409`) and rolls back the status update cleanly so seats and status never diverge.
- **Atomic Seat Top-Up (`POST /api/events/{event_id}/add-seats`):** Adds seats in a single conditional `UPDATE` checking `available_seats <= MAX_AVAILABLE_SEATS - seats`, raising `409 Seat limit exceeded` on overflow rather than silently wrapping.

### 5. Repository Structure

```text
EventHub-fresh/
├── backend/
│   ├── main.py                      # Vercel FastAPI entry point (imports app)
│   ├── vercel.json                  # FastAPI preset configuration
│   ├── requirements.txt             # Production dependencies
│   ├── requirements-dev.txt         # Test & coverage dependencies
│   └── app/
│       ├── main.py                  # FastAPI lifespan, CORS, routers, 422 sanitizer
│       ├── database.py              # SQLite / PostgreSQL engine, FK PRAGMA, pg_advisory_xact_lock
│       ├── models.py                # User, Event, Booking SQLAlchemy ORM models & CHECK constraints
│       ├── schemas.py               # Strict Pydantic v2 request/response schemas (extra="forbid")
│       ├── dependencies.py          # HTTPBearer JWT decoder & live-DB RBAC dependencies
│       ├── event_constraints.py     # Decimal price precision (12,2) & int64 seat caps
│       ├── roles.py                 # Fail-closed role TypeGuard
│       ├── create_admin.py          # Interactive offline admin provisioning CLI
│       ├── routes/                  # auth.py, events.py, bookings.py
│       └── services/                # registration.py, login.py, tokens.py, events.py, bookings.py
├── frontend/
│   ├── index.html                   # Discovery showcase metadata & root mount
│   ├── vercel.json                  # Vite preset + SPA history rewrite
│   ├── public/                      # High-res event photography (arena, solar, comedy, sky, tech)
│   ├── src/
│   │   ├── App.jsx                  # Session restoration, routing, Light Sky Blue ambient canvas & refraction
│   │   ├── main.jsx                 # React root & SVG specular lens setup
│   │   ├── index.css                # Light Sky Blue Apple Liquid Glass styles, ticket notches & accessibility
│   │   ├── config/api.js            # Fetch wrapper, error normalization & VITE_API_BASE_URL resolution
│   │   ├── services/                # authApi.js, eventsApi.js, bookingsApi.js, sessionStorage.js
│   │   ├── hooks/useDialogAction.js # Shared modal submit/error lifecycle hook
│   │   ├── utils/                   # Date/UTC formatting, client validation, filter serialization
│   │   └── components/              # Navbar, EventCard, BookingCard, Dashboards, Modals & ui/ primitives
│   ├── tests/                       # 16 Vitest unit & integration test files (103 tests)
│   └── e2e/                         # Playwright specs (discovery, E2E persistence, WCAG/responsive audit)
├── screenshots/                     # Light Sky Blue UI screenshots + index
├── reports/                         # Phase-by-phase TDD logs, JUnit XML & coverage artifacts
└── start-eventhub.bat               # Windows one-click dev launcher (FastAPI + Vite)
```

---

## API Reference

The backend exposes **12 endpoints** (`11` core domain operations plus `GET /api/auth/me` session verification). Interactive docs are served at `/docs` (Swagger UI) and `/redoc`. Protected routes require `Authorization: Bearer <access_token>`.

| Method | Path | Access | Success | Notes |
| --- | --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | `201` | Creates regular `"user"` account (`email`, 12–128 char `password`); rejects extra fields |
| `POST` | `/api/auth/login` | Public | `200` | Constant-time credential check; returns `access_token`, `token_type: "bearer"` |
| `GET` | `/api/auth/me` | Signed in | `200` | Re-validates token signature & reads current DB `id`, `email`, `role` |
| `GET` | `/api/events` | Signed in | `200` | Lists upcoming events (`date_time > now`), earliest first (includes sold-out) |
| `GET` | `/api/events/search` | Signed in | `200` | Case-insensitive partial `name`/`venue`/`category` + inclusive UTC date & decimal price bounds |
| `POST` | `/api/events` | Admin | `201` | Creates an event (`409` on duplicate `event_code`) |
| `PUT` | `/api/events/{event_id}` | Admin | `200` | Replaces all writable fields (`404` if missing, `409` on duplicate code) |
| `DELETE` | `/api/events/{event_id}` | Admin | `204` | Deletes event only if it has zero booking history (`409` otherwise) |
| `POST` | `/api/events/{event_id}/add-seats` | Admin | `200` | Atomically increments `available_seats` with int64 overflow guard |
| `POST` | `/api/events/{event_id}/book` | Signed in | `201` | Atomically deducts `tickets` and freezes `total_price` receipt |
| `GET` | `/api/bookings/me` | Signed in | `200` | Lists caller's bookings newest-first, joined with current event details |
| `POST` | `/api/bookings/{booking_id}/cancel` | Owner | `200` | Cancels caller's confirmed booking & restores seats if event hasn't started |

### Error Semantics

| Status | Meaning |
| --- | --- |
| `401` | Missing/malformed bearer header, invalid signature, expired token, or invalid login credentials |
| `403` | Authenticated user lacks `"admin"` role or persisted role fails validation |
| `404` | Missing event, missing booking, or booking owned by another user |
| `409` | Duplicate email or event code, insufficient seats, capacity overflow, event already started, repeated cancellation, or deleting an event with bookings |
| `422` | Invalid payload fields, extra keys (`extra="forbid"`), negative price, reversed date/price filter range |

<details>
<summary><strong>Sample payloads &amp; PowerShell API walk-through</strong></summary>

Create an event (`POST /api/events`):

```json
{
  "event_code": "JAZZ-2030-01",
  "name": "Midnight Jazz",
  "venue": "Harbor Conservatory",
  "category": "Music",
  "date_time": "2030-10-18T19:00:00Z",
  "ticket_price": "45.00",
  "available_seats": 15
}
```

Test authenticated endpoints from PowerShell without logging secrets:

```powershell
$api = 'http://127.0.0.1:8000/api'
$credential = Get-Credential -Message 'Enter your EventHub email and password'
try {
    $body = @{ email = $credential.UserName; password = $credential.GetNetworkCredential().Password } | ConvertTo-Json
    $session = Invoke-RestMethod -Method Post -Uri "$api/auth/login" -ContentType 'application/json; charset=utf-8' -Body $body
    $headers = @{ Authorization = "Bearer $($session.access_token)" }
    Invoke-RestMethod -Uri "$api/auth/me" -Headers $headers
    Invoke-RestMethod -Uri "$api/events/search?category=Music&min_price=0&max_price=50" -Headers $headers
    Invoke-RestMethod -Uri "$api/bookings/me" -Headers $headers
} finally {
    Remove-Variable credential, body, session, headers -ErrorAction SilentlyContinue
}
```

</details>

---

## Quick Start

These instructions use Windows PowerShell from the repository root (the folder containing [`start-eventhub.bat`](start-eventhub.bat)).

### 1. Prerequisites

| Requirement | Purpose | Verified Environment |
| --- | --- | --- |
| Python 3.11+ (SQLite 3.35+) | FastAPI, SQLite `RETURNING`, Pytest | Python 3.14 · SQLite 3.50 |
| Node.js 22.12+ & npm | React 19, Vite 7, Vitest | Node.js 24 · npm 11 |
| Google Chrome | Required by Playwright E2E channel | Chrome Desktop |

### 2. Install Dependencies

```powershell
$root = (Get-Location).Path

Set-Location "$root\backend"
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt

Set-Location "$root\frontend"
npm.cmd install
Set-Location $root
```

### 3. Configure Environment Variables

Generate `backend/.env` with a cryptographically random 64-hex signing key and copy `frontend/.env.example`:

```powershell
if (-not (Test-Path -LiteralPath 'backend\.env')) {
    .\backend\.venv\Scripts\python.exe -c "from pathlib import Path; import secrets; p = Path('backend/.env.example'); Path('backend/.env').write_text(p.read_text().replace('JWT_SECRET_KEY=', 'JWT_SECRET_KEY=' + secrets.token_hex(32)), encoding='utf-8')"
}
if (-not (Test-Path -LiteralPath 'frontend\.env')) {
    Copy-Item -LiteralPath 'frontend\.env.example' -Destination 'frontend\.env'
}
```

| Variable | Default / Requirement | Component |
| --- | --- | --- |
| `DATABASE_URL` | `sqlite:///./data/eventhub.db` (PostgreSQL URL required when `VERCEL=1`) | Backend & CLI |
| `JWT_SECRET_KEY` | Required, nonblank, >= 32 UTF-8 bytes | Backend |
| `JWT_ALGORITHM` | `HS256` | Backend |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `30` (positive integer) | Backend |
| `CORS_ORIGINS` | Comma-separated allowed origins (local Vite ports allowed by default) | Backend |
| `VITE_API_BASE_URL` | `http://127.0.0.1:8000` | Frontend |

### 4. Create the First Administrator & Start Servers

```powershell
Set-Location "$root\backend"
.\.venv\Scripts\python.exe -m app.create_admin
Set-Location $root
.\start-eventhub.bat
```

| Service | Local Address |
| --- | --- |
| EventHub Web App | http://127.0.0.1:5173 |
| FastAPI Swagger Docs | http://127.0.0.1:8000/docs |
| OpenAPI JSON Contract | http://127.0.0.1:8000/openapi.json |

<details>
<summary><strong>Start backend and frontend manually in separate terminals</strong></summary>

```powershell
# Terminal 1 — FastAPI Backend
Set-Location .\backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --env-file .env --reload --host 127.0.0.1 --port 8000

# Terminal 2 — React / Vite Frontend
Set-Location .\frontend
npm.cmd run dev
```

</details>

---

## Testing

### Backend (Pytest — 397 tests)

```powershell
Set-Location .\backend
.\.venv\Scripts\python.exe -m pytest -q
```

Focused suites and coverage:

```powershell
.\.venv\Scripts\python.exe -m pytest -q --cov=app --cov-branch --cov-report=term-missing
.\.venv\Scripts\python.exe -m pytest -q tests/integration/test_concurrency_suite.py
.\.venv\Scripts\python.exe -m pytest -q tests/integration/test_security_suite.py
.\.venv\Scripts\python.exe -m pytest -q tests/integration/test_system_e2e_persistence.py
```

### Frontend Unit & Integration (Vitest — 16 files, 103 tests)

```powershell
Set-Location .\frontend
npm.cmd test
npm.cmd run build
```

### Browser E2E & WCAG Accessibility (Playwright + axe-core — 12 tests)

Starts isolated Vite (`5174`) and FastAPI (`8010`) servers backed by a temporary SQLite database. Leave both ports free before running:

```powershell
Set-Location .\frontend
.\node_modules\.bin\playwright.cmd test
```

---

## Deployment

EventHub is configured for split deployment on **Vercel** using the repository configurations [`backend/vercel.json`](backend/vercel.json) and [`frontend/vercel.json`](frontend/vercel.json):

1. **Backend Project (`backend/` root, FastAPI preset):**
   - Connect a hosted PostgreSQL database (e.g., Neon Postgres via Vercel Marketplace) and set `DATABASE_URL`.
   - Set a high-entropy `JWT_SECRET_KEY` and set `CORS_ORIGINS` to your deployed frontend HTTPS origin (e.g., `https://event-coral-gamma.vercel.app`).
   - Run `python -m app.create_admin` once from `backend/` with the hosted `DATABASE_URL` exported to provision the initial admin account.
2. **Frontend Project (`frontend/` root, Vite preset):**
   - Set `VITE_API_BASE_URL` for the `production` target to the deployed backend origin before triggering the production build (Vite embeds `VITE_*` variables at build time).
   - [`frontend/vercel.json`](frontend/vercel.json) rewrites all client paths (`/(.*)`) to `/index.html` so direct links such as `/login`, `/bookings`, and `/admin` survive reloads.

---

## Troubleshooting

| Symptom | Resolution |
| --- | --- |
| API startup fails on missing `JWT_SECRET_KEY` | Ensure `backend/.env` has a >= 32-byte key and start Uvicorn from `backend/` with `--env-file .env`. |
| Admin sign-in fails after CLI provisioning | Run `app.create_admin` and Uvicorn from the same directory or with identical `DATABASE_URL`. |
| Empty event catalog after first boot | Fresh databases contain zero seed events; sign in as admin and create an event with a future UTC timestamp. |
| Frontend requests fail CORS or network checks | Check `VITE_API_BASE_URL`, rebuild production Vite assets if changed, and ensure the frontend origin is listed in `CORS_ORIGINS`. |
| Deleting an event returns `409 Conflict` | Referential integrity protects events with confirmed or cancelled booking history; test deletion on an unbooked event. |

---

## TDD History & AI Usage

Development proceeded incrementally in **Red → Green → Refactor** phases across 25+ milestones, with commit-level test reports and JUnit/coverage artifacts archived in [`reports/`](reports/). Automated security, concurrency, and browser accessibility suites complement unit tests to catch real-world integration failures such as CORS preflight rejections, foreign-key deletion errors, and large-total rounding edge cases.

<details>
<summary><strong>Phase-by-phase TDD reports &amp; AI tool summary</strong></summary>

| Area | Details |
| --- | --- |
| **Phase Reports** | Full phase history (`phase-01-setup.md` through `phase-25-final-audit.md` and `redesign-review.md`) is recorded under [`reports/`](reports/). |
| **AI Tooling** | **ChatGPT** & **ChatGPT Codex** assisted with planning, backend/concurrency modules, and earlier regression harnesses; **Gemini in Antigravity** built the React frontend, integration/axe-core E2E suites, Light Sky Blue Liquid Glass UI redesign, screenshot refresh, and Vercel deployment. |

</details>
