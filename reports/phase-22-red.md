# Phase 22 RED — System Integration, Security, Concurrency & End-to-End Testing

Verified Phase 21 RED (`21b2f36`), GREEN (`527f6c3`), and REFACTOR (`ad707dd`) commits in Git history, each with `Author: Sarvesh <sarveshm4444@gmail.com>` and `Co-authored-by: Gemini (Antigravity) <AI@users.noreply.github.com>`. All application source files remained unmodified during Phase 22 RED (`git diff --exit-code ad707dd -- backend/app frontend/src` and `git diff --check` exited `0`).

## Test Suites Added in Phase 22 RED

- `backend/tests/integration/test_system_e2e_persistence.py`: End-to-end API workflow and application restart persistence across separate `TestClient` lifespans on the same SQLite file, plus reproducible defect contracts for `DELETE /api/events/:id` when bookings exist and `OPTIONS` CORS preflight support for local Vite origins.
- `backend/tests/integration/test_security_suite.py`: Exhaustive security suite covering unauthenticated blocks across all 10 protected routes, expired/tampered/`alg=none`/wrong-secret JWT rejection, RBAC enforcement & registration mass-assignment rejection (`role: "admin"`), Argon2id hash & zero secret leakage, cross-user IDOR isolation, SQL injection resistance (`' OR '1'='1`, `DROP TABLE`, wildcard `%`), and safe XSS payload persistence.
- `backend/tests/integration/test_concurrency_suite.py`: Barrier-synchronized `ThreadPoolExecutor` tests verifying simultaneous competition for the last tickets without overbooking, single-restoration semantics on concurrent booking cancellations, mixed concurrent seat additions + bookings inventory consistency, and full transaction rollback upon simulated DB failure.
- `frontend/tests/integration/fullWorkflowIntegration.test.jsx`: Multi-step React SPA workflow tests covering Registration -> Login -> Search/Filter -> Book Ticket -> My Bookings -> Cancel -> Seat Restoration -> Logout (with inert `<script>` XSS text escaping), plus Admin CRUD + Add Seats + network failure recovery + `401` session expiration.
- `frontend/playwright.config.mjs`, `frontend/e2e/globalSetup.mjs`, `frontend/e2e/start_e2e_backend.py`, & `frontend/e2e/eventhub.e2e.spec.js`: Real-browser headless Chrome Playwright E2E harness spawning an isolated Uvicorn FastAPI server (`127.0.0.1:8010`) backed by a disposable temp SQLite database (`%TEMP%/eventhub-e2e-*`) and Vite (`127.0.0.1:5174`).

## Discovered Genuine Defects (Unfixed in RED)

1. **Defect #1 — Missing CORS middleware on FastAPI (`High / Blocker`):** `backend/app/main.py` does not configure `CORSMiddleware`. In a real browser, Vite (`http://127.0.0.1:5174` / `http://localhost:5173`) cross-origin requests to FastAPI (`http://127.0.0.1:8010` / `http://127.0.0.1:8000`) fail `OPTIONS` preflight with `405 Method Not Allowed` and cause Chrome to block API calls with `"Unable to connect to the server. Please try again."`.
2. **Defect #2 — Unhandled foreign key `IntegrityError` when deleting an event with bookings (`High`):** Deleting an event that has existing bookings (`POST /api/events/:id/book` followed by `DELETE /api/events/:id`) hits `PRAGMA foreign_keys = ON` on `bookings.event_id` without catching `IntegrityError` in `backend/app/services/events.py`, crashing FastAPI with HTTP `500 Internal Server Error` instead of returning HTTP `409 Conflict`.

## Actual Execution Results

### Backend Suite (`pytest --cov=app --cov-report=term-missing --junitxml=../reports/phase-22-red-backend-junit.xml`)
- **Result:** **390 collected — 388 passed, 2 failed** (2 existing warnings) in `62.21s` (JUnit: `tests="390" failures="2" errors="0" time="61.647"` at `2026-12-12T10:58:03.244351+05:30`).
- **Failures (both genuine defects above):**
  - `test_deleting_event_with_existing_bookings_returns_conflict_without_crashing` (`500 != 409`)
  - `test_cors_headers_allow_local_frontend_origin_for_preflight_and_api_responses` (`405` on `OPTIONS /api/auth/login`)
- **Security suite (`test_security_suite.py`):** **5/5 passed**.
- **Concurrency suite (`test_concurrency_suite.py`):** **4/4 passed**.
- **Coverage:** **100%** statements (`569/569`) and **100%** branches (`72/72`).

### Frontend Unit & Integration Suite (`vitest run --coverage --reporter=default --reporter=junit --outputFile.junit=coverage/phase-22-red-frontend-junit.xml`)
- **Result:** **87 passed** across **12 files**, 0 failed, 0 errors, 0 skips in `9.01s` (JUnit: `tests="87" failures="0" errors="0" time="24.9821621"` at `2026-12-12T05:29:59.993Z`).
- **V8 Coverage:** **98.99% statements, 92.04% branches, 99.43% functions, 98.97% lines**.

### Live-Browser Playwright E2E (`.\node_modules\.bin\playwright.cmd test`)
- **Result:** **1 run — 1 failed** in `10.913s` (JUnit: `tests="1" failures="1" errors="0" time="15.604346"` at `2026-12-12T05:32:29.340Z`).
- **Failure detail:** Headless Chrome remained at `http://127.0.0.1:5174/login` displaying alert `"Unable to connect to the server. Please try again."` because FastAPI rejected cross-origin requests from `http://127.0.0.1:5174` (confirming Defect #1 end-to-end).

## Archived Reports & Verification Hashes
- `reports/phase-22-red-backend-junit.xml`
- `reports/phase-22-red-frontend-junit.xml` (SHA-256: `B8761927347BAA1878817E8478FB3EB60B2A6792D42EF8B0B86537C6A0A848A7`)
- `reports/phase-22-red-frontend-coverage-summary.json` (SHA-256: `00337B4802AFA5CF0FDD22D251972E2353D348B7C646EF3CD67F155B37324952`)
- `reports/phase-22-red-e2e-junit.xml` (SHA-256: `5C54366420DCBA3F05EC487D989A1628CD222E9EDD112A02833315DCDE84AA35`)
