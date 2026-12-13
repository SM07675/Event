<div align="center">

# EventHub

**Discover live events, reserve tickets, and manage seat availability.**

React 19 · FastAPI · SQLAlchemy · SQLite · Tailwind CSS 4

[Quick start](#quick-start) · [Product tour](#product-tour) · [API reference](#api-reference) · [Testing](#testing) · [Architecture](#architecture) · [TDD history](#tdd-history) · [My AI Usage](#my-ai-usage)

</div>

[![Upcoming events with date and price filters, venue details, available seats and booking actions](screenshots/03-events-dashboard-desktop.png)](screenshots/README.md)

EventHub is a full-stack ticket booking system built for the **Incubyte TDD Kata**. Attendees can search upcoming events, book multiple tickets and cancel before the start time. Administrators manage events, prices and inventory. When two people try to reserve the last seat, a conditional database update lets only one booking succeed.

| Latest recorded run · 12 December 2026 | Passed | Line coverage | Branch coverage |
| --- | ---: | ---: | ---: |
| [FastAPI · Pytest](reports/redesign-backend-junit.xml) | 397 | [100%](reports/redesign-backend-coverage.xml) | 100% |
| [React · Vitest and Testing Library](reports/redesign-frontend-junit.xml) | 102 | [99.23%](reports/redesign-frontend-coverage.json) | 92.91% |
| [Chrome · Playwright and axe-core](reports/redesign-e2e-junit.xml) | 7 | — | — |

**[506 tests passed](reports/redesign-review.md)** · 0 failed · 0 skipped · Production build passed

**Reviewers** can open the [screenshot gallery](screenshots/README.md), [test report](reports/final-test-report.md), [assessment audit](reports/phase-25-final-audit.md) and [conversation inventory](prompts/README.md). Submission remains on hold while the original AI conversations are collected and verified.

## Quick start

These commands use Windows PowerShell from the repository root. Open PowerShell in the folder that contains [start-eventhub.bat](start-eventhub.bat). If the project is already installed, go directly to [Start the application](#start-the-application).

### 1. Check prerequisites

| Requirement | Purpose |
| --- | --- |
| Python 3.11+ with SQLite 3.35+ | API, SQLite `RETURNING` and backend tests |
| Node.js 22.12+ and npm | React, Vite and Vitest |
| Google Chrome | Required for the configured Playwright browser tests |
| Git | Inspect commits and reproduce development history |

The review environment used Python 3.14.6, SQLite 3.50.4, Node.js 24.19.0 and npm 11.17.0.

```powershell
$root = (Get-Location).Path
python -c "import sys, sqlite3; print(sys.version); print('SQLite', sqlite3.sqlite_version)"
node --version
npm.cmd --version
git --version
```

### 2. Install the backend and frontend

The development requirements include the API packages and test tools. Calling the virtual environment's Python directly also works when PowerShell blocks activation scripts.

```powershell
Set-Location "$root\backend"
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m pip check

Set-Location "$root\frontend"
npm.cmd install
Set-Location $root
```

For an API-only installation, use [requirements.txt](backend/requirements.txt) in place of [requirements-dev.txt](backend/requirements-dev.txt). If your checkout includes a matching `package-lock.json`, you can use `npm.cmd ci` for a clean frontend install.

### 3. Configure local settings

Run this once from the root. It generates a private signing key using Python's `secrets` module and leaves existing environment files untouched.

```powershell
if (-not (Test-Path -LiteralPath 'backend\.env')) {
    .\backend\.venv\Scripts\python.exe -c "from pathlib import Path; import secrets; p = Path('backend/.env.example'); Path('backend/.env').write_text(p.read_text().replace('JWT_SECRET_KEY=', 'JWT_SECRET_KEY=' + secrets.token_hex(32)), encoding='utf-8')"
}
if (-not (Test-Path -LiteralPath 'frontend\.env')) {
    Copy-Item -LiteralPath 'frontend\.env.example' -Destination 'frontend\.env'
}
```

If an existing `backend/.env` contains an empty `JWT_SECRET_KEY`, fill it before starting the server. Keep both `.env` files out of Git. Only public configuration belongs in `VITE_*` variables.

| Variable | Default or requirement | Used by |
| --- | --- | --- |
| `DATABASE_URL` | `sqlite:///./data/eventhub.db` | Backend and admin CLI |
| `JWT_SECRET_KEY` | Required, nonblank, at least 32 UTF-8 bytes | Backend |
| `JWT_ALGORITHM` | `HS256` only | Backend |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `30`, positive integer | Backend |
| `VITE_API_BASE_URL` | `http://127.0.0.1:8000` | Frontend |

See the [backend template](backend/.env.example) and [frontend template](frontend/.env.example). Start the API and CLI from `backend/` so both resolve the relative SQLite path to the same file. Existing shell variables take precedence over the backend environment file.

### 4. Create the first administrator

A fresh installation has no preloaded events or default credentials. Create an administrator from a trusted local terminal to populate the catalog.

```powershell
Set-Location "$root\backend"
.\.venv\Scripts\python.exe -m app.create_admin
Set-Location $root
```

Enter an email and a password of **12–128 characters**, then confirm the password. The prompt hides both entries. The CLI also accepts an email argument, for example `python -m app.create_admin admin@example.com` when the virtual environment is active. It refuses to overwrite or promote an existing account. Public registration always creates an attendee.

### Start the application

From the repository root, launch both servers in separate windows.

```powershell
.\start-eventhub.bat
```

| Service | Local address |
| --- | --- |
| EventHub | [Sign in](http://127.0.0.1:5173/login) · [Create account](http://127.0.0.1:5173/register) |
| API explorer | [Swagger UI](http://127.0.0.1:8000/docs) · [ReDoc](http://127.0.0.1:8000/redoc) |
| Machine-readable contract | [OpenAPI JSON](http://127.0.0.1:8000/openapi.json) |

<details>
<summary><strong>Start each server manually</strong></summary>

Open two PowerShell windows in the repository root. In the first, start FastAPI.

```powershell
Set-Location .\backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --env-file .env --reload --host 127.0.0.1 --port 8000
```

In the second, start Vite.

```powershell
Set-Location .\frontend
npm.cmd run dev
```

</details>

Press **Ctrl+C** in each server window to stop it. The API and admin CLI create the database directory and missing tables automatically. Data persists across restarts.

## Product tour

### Try a complete booking

1. **Create an event.** Sign in as the administrator. In **Admin → Create event**, enter a unique code, name, venue, category and a future time in UTC. Set the price to `₹45.00` and the available seats to `15`.
2. **Find the event.** Log out, register a separate attendee and sign in. Open **Events**, enter the venue and select **Apply filters**. On mobile, expand **Event filters** first.
3. **Reserve three seats.** Select **Book ticket**, enter `3` and check the `₹135.00` estimate. Confirm the booking. The remaining count should be `12`.
4. **Check the receipt.** Open **My Bookings** and reload the page. The confirmed booking retains its `₹135.00` total even if the administrator changes the ticket price later.
5. **Cancel before the event starts.** Confirm cancellation and return to **Events**. With no other changes, the count returns to `15`. The cancelled record remains in history.

| Choose tickets | Confirmed reservation |
| --- | --- |
| [![Booking dialog with quantity controls and estimated total](screenshots/05-booking-dialog-desktop.png)](screenshots/05-booking-dialog-desktop.png) | [![Booking confirmation and updated inventory](screenshots/06-booking-confirmation-desktop.png)](screenshots/06-booking-confirmation-desktop.png) |

### Manage events

Admins land on `/admin` and can also use the attendee screens. The console shows upcoming events, available seats and sold-out events. **Edit** replaces the event details, including the available count. **Add seats** increases the current count by a positive amount.

[![Admin console with inventory totals, event schedules and row actions](screenshots/10-admin-dashboard-desktop.png)](screenshots/10-admin-dashboard-desktop.png)

<details>
<summary><strong>Browse all screens, including mobile and tablet</strong></summary>

| Sign in | Create an account |
| --- | --- |
| ![Sign-in form](screenshots/01-login-desktop.png) | ![Registration form and password guidance](screenshots/02-register-desktop.png) |

| Filtered events | My Bookings |
| --- | --- |
| ![Search results filtered by name](screenshots/04-events-search-filter-desktop.png) | ![Booking details and original price](screenshots/07-my-bookings-desktop.png) |

| Confirm cancellation | Cancelled booking |
| --- | --- |
| ![Cancellation confirmation dialog](screenshots/08-booking-cancel-dialog-desktop.png) | ![Cancelled booking retained in history](screenshots/09-booking-cancelled-desktop.png) |

| Create event | Edit event | Add seats |
| --- | --- | --- |
| ![New event form](screenshots/11-admin-create-event-desktop.png) | ![Prepopulated event editor](screenshots/12-admin-edit-event-desktop.png) | ![Seat addition form](screenshots/13-admin-add-seats-desktop.png) |

| Mobile sign-in | Mobile events | Mobile admin |
| --- | --- | --- |
| ![Mobile authentication](screenshots/14-login-mobile.png) | ![Collapsible event filters](screenshots/15-events-mobile.png) | ![Stacked admin actions](screenshots/16-admin-mobile.png) |

![Tablet dashboard with a two-column event layout](screenshots/17-events-tablet.png)

</details>

## API reference

The API implements **11 assessment operations** plus `GET /api/auth/me` for session verification. Use `Authorization: Bearer <access_token>` on protected routes. In [Swagger UI](http://127.0.0.1:8000/docs), execute login first, then paste the returned `access_token` into **Authorize**.

| Method | Path | Access | Success |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Public | `201` · New attendee |
| POST | `/api/auth/login` | Public | `200` · Identity, bearer token and token type |
| GET | `/api/auth/me` | Signed in | `200` · Current identity and role |
| GET | `/api/events` | Signed in | `200` · Upcoming events, earliest first |
| GET | `/api/events/search` | Signed in | `200` · Matching upcoming events |
| POST | `/api/events` | Admin | `201` · Created event |
| PUT | `/api/events/{event_id}` | Admin | `200` · Updated event |
| DELETE | `/api/events/{event_id}` | Admin | `204` · No response body |
| POST | `/api/events/{event_id}/add-seats` | Admin | `200` · Updated event |
| POST | `/api/events/{event_id}/book` | Signed in | `201` · Confirmed booking |
| GET | `/api/bookings/me` | Signed in | `200` · Own bookings, newest first |
| POST | `/api/bookings/{booking_id}/cancel` | Owner | `200` · Cancelled booking |

### Requests and filters

Registration and login accept `email` and `password` only. Event creation and full replacement use all seven fields shown below. The server generates the ID. Choose a future date to make the event appear in the catalog.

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

- **Search** combines `name`, `venue` and `category` as case-insensitive partial matches. The bounds `start_date`, `end_date`, `min_price` and `max_price` are inclusive. Supply ISO 8601 timestamps. Times without offsets are treated as UTC.
- **Book** with `{"tickets": 3}`. **Add seats** with `{"seats": 5}`. Both require positive JSON integers. Cancellation needs no body.
- **Prices** accept up to 12 digits in total and two decimal places. Monetary amounts are returned as decimal strings. Zero-price events and zero available seats are valid.
- **Empty results** return `[]`. Sold-out upcoming events stay visible. Started events disappear from listing and search.

### Try the API from PowerShell

With the API running, use an existing account to inspect your identity, search for music events and list your own bookings. The example prompts for credentials and prints neither the password nor the token.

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

| HTTP error | What to check |
| --- | --- |
| `401` | Incorrect credentials, missing or expired token, invalid signature or deleted account |
| `403` | Missing admin role or unrecognized stored role |
| `404` | Missing event, missing booking or a booking owned by another account |
| `409` | Duplicate email or code, unavailable seats, capacity overflow, late or repeated cancellation, or deletion of an event with booking history |
| `422` | Missing fields, invalid types, negative prices, unsupported timestamps or reversed ranges |

## Testing

Start each command block in a new PowerShell window at the repository root. Generated files under `coverage/` are local. The dated evidence in [reports/](reports/) stays separate.

### Backend

```powershell
Set-Location .\backend
.\.venv\Scripts\python.exe -m pytest -q --cov=app --cov-branch --cov-report=term-missing --cov-report=xml:coverage/local-coverage.xml --junitxml=coverage/local-junit.xml
```

[Pytest fixtures](backend/tests/conftest.py) supply temporary database paths and signing keys. For a focused run from `backend/`, choose one command below.

```powershell
.\.venv\Scripts\python.exe -m pytest -q -m unit
.\.venv\Scripts\python.exe -m pytest -q -m integration
.\.venv\Scripts\python.exe -m pytest -q tests/integration/test_concurrency_suite.py
.\.venv\Scripts\python.exe -m pytest -q tests/integration/test_security_suite.py
.\.venv\Scripts\python.exe -m pytest -q tests/integration/test_system_e2e_persistence.py
```

### Frontend

```powershell
Set-Location .\frontend
npm.cmd run test:coverage -- --coverage.reportsDirectory=coverage/local --reporter=default --reporter=junit --outputFile.junit=coverage/local-junit.xml
```

For a normal run use `npm.cmd test` from `frontend/`. Use `npm.cmd run test:watch` while editing. The coverage command writes an HTML report at `frontend/coverage/local/index.html` and JUnit results at `frontend/coverage/local-junit.xml`.

### Browser workflows

The [Playwright setup](frontend/e2e/globalSetup.mjs) starts Vite on port `5174` and FastAPI on `8010` with a temporary SQLite database. Leave both ports free. The current harness expects the Windows virtual environment path and the installed Chrome channel.

```powershell
Set-Location .\frontend
$env:PLAYWRIGHT_JUNIT_OUTPUT = 'coverage/local-e2e.xml'
.\node_modules\.bin\playwright.cmd test
Remove-Item Env:PLAYWRIGHT_JUNIT_OUTPUT
```

The suite covers admin event creation, seat additions and deletion, attendee registration, login, search, booking, reload, cancellation and restored inventory. It also checks keyboard focus, automated accessibility rules, reduced motion and responsive layouts including a 320 px filter workflow.

<details>
<summary><strong>Capture a fresh gallery without replacing the README images</strong></summary>

```powershell
Set-Location .\frontend
$env:CAPTURE_SCREENSHOTS = '1'
$env:SCREENSHOT_PHASE = 'local-' + (Get-Date -Format 'yyyyMMdd-HHmmss')
try {
    .\node_modules\.bin\playwright.cmd test
} finally {
    Remove-Item Env:CAPTURE_SCREENSHOTS, Env:SCREENSHOT_PHASE
}
```

Find the new PNG files under `reports/screenshots/local-*/`. The data and accounts in the gallery come from isolated browser tests.

</details>

### Production build and local preview

```powershell
Set-Location .\frontend
npm.cmd run build
npm.cmd run preview -- --host 127.0.0.1 --port 5173 --strictPort
```

Vite writes the build to `frontend/dist/`. Stop the Vite development server before previewing on port `5173`. Keep FastAPI running on `8000`. The preview uses a permitted local origin. A deployed SPA also needs a history fallback to `index.html` for deep links, an appropriate API base URL at build time and an explicit backend origin allowlist.

### Deploy the frontend on Vercel

Set the Vercel project root to `frontend`, select the Vite preset, and set `VITE_API_BASE_URL` to the public HTTPS URL of your FastAPI service before building. The Vercel rewrite keeps routes such as `/login` and `/bookings` working after a refresh.

For an all-Vercel deployment, create a second project with the FastAPI preset and the `backend` root. Connect a PostgreSQL database through Vercel Marketplace and use the integration's `DATABASE_URL` in the backend project. Set a new `JWT_SECRET_KEY` there and add the frontend's HTTPS origin to `CORS_ORIGINS`. Deploy the API before setting `VITE_API_BASE_URL` on the frontend project. Redeploy the frontend to apply the new build-time value.

Development uses file-backed SQLite. The cloud database starts empty. To create an administrator, run `python -m app.create_admin` from `backend/` with the hosted `DATABASE_URL` available to that process. Enter the account details interactively.

## Architecture

```mermaid
flowchart LR
    UI["React 19 and Tailwind CSS"] -->|JSON and bearer token| API["FastAPI routes"]
    API --> Auth["JWT and role checks"]
    Auth -->|Current identity| Service["Event and booking services"]
    API -->|Public account requests| Service
    Service --> ORM["SQLAlchemy sessions"]
    ORM --> DB[("SQLite")]
```

| Area | Where to start | Responsibility |
| --- | --- | --- |
| Browser | [App.jsx](frontend/src/App.jsx) · [Components](frontend/src/components/) · [Styles](frontend/src/index.css) | Session restoration, role-aware navigation, forms and dialogs |
| HTTP client | [API client](frontend/src/config/api.js) · [Services](frontend/src/services/) · [Validation](frontend/src/utils/) | Requests, errors, filters and display formatting |
| API | [FastAPI entry point](backend/app/main.py) · [Routes](backend/app/routes/) · [Schemas](backend/app/schemas.py) | Startup, CORS, request validation and responses |
| Identity | [Dependencies](backend/app/dependencies.py) · [JWT](backend/app/services/tokens.py) · [Admin CLI](backend/app/create_admin.py) | Authenticated identity, permissions and trusted provisioning |
| Business rules | [Events](backend/app/services/events.py) · [Bookings](backend/app/services/bookings.py) | Upcoming queries, event writes, reservations and cancellation |
| Storage | [Models](backend/app/models.py) · [Database](backend/app/database.py) | Constraints, foreign keys and transaction boundaries |
| Verification | [Pytest](backend/tests/) · [Vitest](frontend/tests/) · [Playwright](frontend/e2e/) | Service, API, UI and browser regression tests |

### Data model

```mermaid
erDiagram
    USERS ||--o{ BOOKINGS : places
    EVENTS ||--o{ BOOKINGS : receives
    USERS {
        int id PK
        string email UK
        string password_hash
        string role
    }
    EVENTS {
        int id PK
        string event_code UK
        string name
        string venue
        string category
        datetime date_time
        decimal ticket_price
        int available_seats
    }
    BOOKINGS {
        int id PK
        int user_id FK
        int event_id FK
        int tickets
        string total_price
        datetime booked_at
        string status
    }
```

**What happens when two users want the last seat?** The booking service checks the start time and available count in the same SQL update that deducts seats. It uses the returned ticket price to calculate the total and inserts the booking in that transaction. If the insert fails, the seat deduction rolls back. The second request gets `409` if the first took the remaining seat.

**What happens if someone cancels twice?** Only a confirmed booking belonging to the caller can move to `cancelled`. Restoring the exact ticket count also checks that the event is still upcoming and the result fits SQLite's integer range. Both writes commit together. A second cancellation cannot restore seats again.

**What survives a price change?** History joins current event details with the original booking total. The backend calculates the total with decimal arithmetic and stores it as text to preserve cents. The frontend uses integer cents for estimates. Foreign keys prevent deletion of events with booking history, including cancelled reservations.

### Security and limits

- Registration normalizes email addresses and hashes passwords with Argon2id. Public requests cannot assign roles. Unknown accounts and incorrect passwords receive the same login error.
- Protected requests verify the HS256 signature and required `sub`, `iat` and `exp` claims. The current database row supplies the role. An admin can manage events but cannot view or cancel another user's bookings.
- The SPA stores the bearer token in `localStorage` and rechecks it through `/api/auth/me` on reload. Logout clears the local token. An already copied token can remain valid until expiry.
- This application manages reservations and inventory. It does not collect payments or assign numbered seats. SQLite serializes writes. The project has no automated schema migration step.
- The recorded browser run used Chrome. Manual screen-reader checks, other browsers and a current online dependency advisory scan remain unverified.

## Troubleshooting

| Symptom | Check or fix |
| --- | --- |
| Startup reports a missing signing key | Check `backend/.env` and start Uvicorn with `--env-file .env` from `backend/`. Restart after configuration changes. |
| Admin sign-in fails after provisioning | Run the CLI and API from the same directory with the same `DATABASE_URL`. The CLI never upgrades an existing attendee account. |
| No events appear | Create a future event in UTC, then clear any search filters. A fresh database starts empty. |
| The browser cannot reach the API | Open [the API schema](http://127.0.0.1:8000/openapi.json). Verify `VITE_API_BASE_URL` and restart Vite. Local CORS allows `localhost` and `127.0.0.1` on ports `5173` and `5174`. |
| Port already in use | Run `Get-NetTCPConnection -State Listen -LocalPort 5173,5174,8000,8010 -ErrorAction SilentlyContinue`. Stop the conflicting development server in its own terminal. |
| Playwright cannot start | Confirm Chrome is installed, `backend/.venv/Scripts/python.exe` exists and the two test ports are free. |
| Deleting an event returns `409` | Booking history protects the event. Use an unbooked event to test deletion. |

## TDD history

The repository records failing tests, minimal implementations and subsequent refactors as separate commits across the main feature phases. For a concrete example, compare the [ticket booking RED](reports/phase-13-red.md), [GREEN](reports/phase-13-green.md) and [REFACTOR](reports/phase-13-refactor.md) reports with the corresponding Git changes.

```powershell
git status --short --branch
git log --oneline --reverse
git show --stat 3a71143
git show --stat c289a06
git show --stat 629cf1b
git log --format=full -5
```

<details>
<summary><strong>Phase-by-phase commits and test reports</strong></summary>

| Phase | Scope | RED Commit | GREEN Commit | REFACTOR Commit | Reports |
| --- | --- | --- | --- | --- | --- |
| **1–2** | Project setup and test infrastructure | — | — | — | `0debed2` · [Setup](reports/phase-01-setup.md) · [Tests](reports/phase-02-setup.md) |
| **3** | SQLite persistence & transactions | `ac5a8fe` | `a1012dd` | `21bd1db` | [red](reports/phase-03-red.md) / [`green`](reports/phase-03-green.md) / [`refactor`](reports/phase-03-refactor.md) |
| **4** | User registration & Argon2id | `0974b2d` | `8e14613` | `9928afa` | [red](reports/phase-04-red.md) / [`green`](reports/phase-04-green.md) / [`refactor`](reports/phase-04-refactor.md) |
| **5** | User login verification | `0c3c8b1` | `7eaf0f7` | `23f5df3` | [red](reports/phase-05-red.md) / [`green`](reports/phase-05-green.md) / [`refactor`](reports/phase-05-refactor.md) |
| **6** | JWT auth & `/api/auth/me` | `ec6ec11` | `12ec019` | `da1ad21` | [red](reports/phase-06-red.md) / [`green`](reports/phase-06-green.md) / [`refactor`](reports/phase-06-refactor.md) |
| **7** | RBAC & CLI admin provisioning | `b6b5a7e`, `4345add` | `764043b` | `76dc8c5` | [red](reports/phase-07-red.md) / [`green`](reports/phase-07-green.md) / [`refactor`](reports/phase-07-refactor.md) |
| **8** | Admin event creation | `76b117c` | `7fb17f2` | `2e8fd5a` | [red](reports/phase-08-red.md) / [`green`](reports/phase-08-green.md) / [`refactor`](reports/phase-08-refactor.md) |
| **9** | Upcoming event listing | `dbc147c` | `6cfe837` | `cd40013` | [red](reports/phase-09-red.md) / [`green`](reports/phase-09-green.md) / [`refactor`](reports/phase-09-refactor.md) |
| **10** | Event search & combined filters | `c1dad9b` | `9b007ec` | `57a59dd` | [red](reports/phase-10-red.md) / [`green`](reports/phase-10-green.md) / [`refactor`](reports/phase-10-refactor.md) |
| **11** | Admin event updating | `bae03ba` | `d5d6e52` | `0ae5a89` | [red](reports/phase-11-red.md) / [`green`](reports/phase-11-green.md) / [`refactor`](reports/phase-11-refactor.md) |
| **12** | Admin event deletion | `c163972` | `a5b4076` | `aac54a6` | [red](reports/phase-12-red.md) / [`green`](reports/phase-12-green.md) / [`refactor`](reports/phase-12-refactor.md) |
| **13** | Ticket booking & concurrency | `3a71143` | `c289a06` | `629cf1b` | [red](reports/phase-13-red.md) / [`green`](reports/phase-13-green.md) / [`refactor`](reports/phase-13-refactor.md) |
| **14** | User booking history | `12bd9ed` | `58f324b` | `e6e408f` | [red](reports/phase-14-red.md) / [`green`](reports/phase-14-green.md) / [`refactor`](reports/phase-14-refactor.md) |
| **15** | Booking cancellation & restoration | `2e8cd4c` | `31a0629` | `b8368d2` | [red](reports/phase-15-red.md) / [`green`](reports/phase-15-green.md) / [`refactor`](reports/phase-15-refactor.md) |
| **16** | Admin seat management (`add-seats`) | `c54771f` | `910b2a7` | `4ef4aa6` | [red](reports/phase-16-red.md) / [`green`](reports/phase-16-green.md) / [`refactor`](reports/phase-16-refactor.md) |
| **17** | Frontend authentication & RBAC | `a1bf402` | `3349b1b` | `0268f20` | [red](reports/phase-17-red.md) / [`green`](reports/phase-17-green.md) / [`refactor`](reports/phase-17-refactor.md) |
| **18** | Frontend event dashboard & filters | `1eed200` | `4da9c21` | `10fc71f` | [red](reports/phase-18-red.md) / [`green`](reports/phase-18-green.md) / [`refactor`](reports/phase-18-refactor.md) |
| **19** | Frontend ticket booking dialog | `8d63a57` | `56acd35` | `baa03b7` | [red](reports/phase-19-red.md) / [`green`](reports/phase-19-green.md) / [`refactor`](reports/phase-19-refactor.md) |
| **20** | Frontend My Bookings & cancel flow | `e4760d1` | `b72113d` | `2feae43` | [red](reports/phase-20-red.md) / [`green`](reports/phase-20-green.md) / [`refactor`](reports/phase-20-refactor.md) |
| **21** | Frontend admin dashboard & seats UI | `21b2f36` | `527f6c3` | `ad707dd` | [red](reports/phase-21-red.md) / [`green`](reports/phase-21-green.md) / [`refactor`](reports/phase-21-refactor.md) |
| **22** | System integration, security, concurrency & Playwright E2E | `079cead` | `af6b748` | `ea8f966` | [red](reports/phase-22-red.md) / [`green`](reports/phase-22-green.md) / [`refactor`](reports/phase-22-refactor.md) |
| **23** | UI/UX, WCAG a11y & responsive polish | `1daa3be` | `ca9d78e` | `c3298c8` | [red](reports/phase-23-red.md) / [`green`](reports/phase-23-green.md) / [`refactor`](reports/phase-23-refactor.md) |
| **24** | Documentation, screenshots and compliance | — | — | — | `000cb38` · [Documentation](reports/phase-24-documentation.md) · [Checklist](reports/phase-24-compliance-checklist.md) |
| **24.1** | Interactive admin setup and redirect | `1954cfd` | `a64d86e` | — | [Verification](reports/phase-24-1-admin-setup.md) |
| **25** | Verification and AI archive inventory | — | — | — | `1261531` · [Verification](reports/phase-25-verification.md) · [Audit](reports/phase-25-final-audit.md) |

</details>

The [redesign review](reports/redesign-review.md) records additional regression tests, fixes and screenshots from the working tree based on `1261531`. Those results are separate from the earlier 493-test baseline. Git denied the attempted index write during that review, so the report does not assign commit hashes to those changes.

## My AI Usage

| Tool | Contribution |
| --- | --- |
| ChatGPT | Interpreting the assessment, planning the development sequence and preparing test scenarios |
| ChatGPT Codex | Project setup, backend work through cancellation, Phase 25 verification, UI redesign, boundary fixes, regression tests and this README |
| Gemini in Antigravity | Seat management, the React application, integration and accessibility testing, documentation and admin setup |

### What helped and what needed verification

AI assistance helped expand the test cases beyond the usual booking flow. The concurrency tests exercise competing reservations, simultaneous cancellations and rollback after a failed write. These checks make the inventory rules observable.

The [Phase 22 integration run](reports/phase-22-red.md) exposed two problems that isolated tests had missed. Browser requests failed CORS preflight, and deleting an event with bookings produced a server error. The [follow-up run](reports/phase-22-green.md) checked the fixes against the real API. During the redesign, existing tests also caught ambiguous filter controls, and boundary tests exposed a one-cent rounding error on large totals. These examples are why test output, database state and real browser behavior matter when reviewing generated code.

### Attribution and conversation archive

The 69 commits through `1261531` include 42 ChatGPT and 27 Gemini (Antigravity) co-author trailers. AI-assisted commits use the applicable tool name with two blank lines before the trailer.

**Pending submission requirement.** The [archive inventory](prompts/README.md) identifies the available Antigravity snapshot. Its completeness still needs confirmation. The original ChatGPT and Codex conversations must be supplied and verified, including the later review and documentation work. Keep the original files or permitted public share links in `prompts/`. Do not substitute reconstructed transcripts.

<details>
<summary><strong>Final repository checks and optional Git bundle</strong></summary>

Before packaging, verify the original conversations, check the first commit against the assessment receipt time, review the [assessment audit](reports/phase-25-final-audit.md) and confirm all intended source files, images and reports are committed. A Git bundle only includes committed history.

```powershell
git status --short --branch
git diff --check
git fsck --full --no-dangling
git log --reverse --format="%h %aI %s" | Select-Object -First 1
git ls-files -- prompts screenshots reports
```

Only after the outstanding requirements are resolved, the private submission option can be prepared locally with these commands.

```powershell
git bundle create Sarvesh-Mahajan.bundle --all
git bundle verify Sarvesh-Mahajan.bundle
```

</details>
