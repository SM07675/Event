# EventHub Final Consolidated Test Report

## Current results after the redesign

All 506 tests passed on 12 December 2026. See the [verification report and machine-readable evidence](redesign-review.md).

## Earlier Phase 25 baseline

Run on 12 December 2026 against application commit `a64d86e`. All **493 executed tests passed**, with zero failures and zero skips.

| Suite | Passed | Wall time | Coverage / result |
| --- | ---: | ---: | --- |
| Backend Pytest | 393 | 72.02 s | 100% lines (585/585), 100% branches (74/74) |
| Frontend Vitest | 94 | 15.91 s | 99.23% lines (774/780), 92.83% branches (583/628), 99.24% statements (789/795), 99.45% functions (184/185) |
| Browser Playwright, responsive and axe-core | 6 | 28.8 s | Passed live workflows and automated accessibility assertions |
| Production build | — | 2.79 s | Passed |

Baseline evidence: [backend JUnit](phase-25-backend-junit.xml), [backend coverage](phase-25-backend-coverage.xml), [frontend JUnit](phase-25-frontend-junit.xml), [frontend coverage](phase-25-frontend-coverage-summary.json), and [Playwright JUnit](phase-25-e2e-junit.xml). See the [final audit](phase-25-final-audit.md) for readiness and the [verification log](phase-25-verification.md) for limitations.

## Historical Phase 24 baseline

Generated during **Phase 24** against commit `c3298c8` (`main`) without modifying application source files or weakening existing assertions.

## 1. Executive Summary

| Suite / Artifact | Framework | Executed | Passed | Failed | Skipped | Warnings | Duration | Key Coverage / Bundle Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Backend Unit, Integration, Security & Concurrency | Pytest + pytest-cov | 390 | 390 | 0 | 0 | 2 | 61.62s | **100%** stmts (`580/580`), **100%** branches (`74/74`) |
| Frontend Unit, Integration & Regression | Vitest + RTL + V8 | 91 (13 files) | 91 | 0 | 0 | 0 | 10.51s | **99.24%** stmts (`788/794`), **92.81%** branches (`581/626`), **99.45%** funcs (`183/184`), **99.22%** lines (`773/779`) |
| End-to-End, Responsive & Accessibility | Playwright + `@axe-core/playwright` | 6 (2 specs) | 6 | 0 | 0 | 0 | 19.60s | **0** WCAG 2.1 AA axe violations, **0** viewport overflows |
| Frontend Production Build | Vite 7.3.8 | — | Built | — | — | 0 | 1.33s | `62` modules: JS `286.87 kB` (`84.06 kB` gzip), CSS `39.40 kB` (`7.24 kB` gzip), HTML `0.39 kB` (`0.27 kB` gzip) |
| **Combined Total** | — | **487** | **487** | **0** | **0** | **2** | — | Full stack verified end-to-end |

*(The 2 backend warnings come from upstream dependencies: `StarletteDeprecationWarning` on `httpx`/`starlette.testclient` and `PyJWT InsecureKeyLengthWarning` inside an intentionally negative test probing unapproved 43-byte HS384 tokens.)*

---

## 2. Verification Machine-Readable Reports

- **Backend JUnit XML**: [`final-backend-junit.xml`](final-backend-junit.xml) (`tests="390" errors="0" failures="0" skipped="0" time="61.120"`, timestamp `2026-12-12T11:44:30.895262+05:30`)
- **Backend Coverage XML**: [`final-backend-coverage.xml`](final-backend-coverage.xml) (`580/580` statements, `74/74` branches)
- **Frontend JUnit XML**: [`final-frontend-junit.xml`](final-frontend-junit.xml) (`tests="91" failures="0" errors="0" time="30.4103269"`, timestamp `2026-12-12T06:14:52.564Z`)
- **Frontend V8 Coverage JSON**: [`final-frontend-coverage-summary.json`](final-frontend-coverage-summary.json)
- **Playwright E2E & Axe JUnit XML**: [`final-e2e-junit.xml`](final-e2e-junit.xml) (`tests="6" failures="0" skipped="0" errors="0" time="19.603131"`, timestamp `2026-12-12T06:15:12.044Z`)

---

## 3. Detailed Coverage Breakdown

### Backend (`app/`)
- `app/create_admin.py`: 51 stmts, 6 branches — **100%**
- `app/database.py`: 30 stmts, 2 branches — **100%**
- `app/dependencies.py`: 34 stmts, 8 branches — **100%**
- `app/event_constraints.py`: 3 stmts, 0 branches — **100%**
- `app/main.py`: 30 stmts, 0 branches — **100%**
- `app/models.py`: 35 stmts, 0 branches — **100%**
- `app/roles.py`: 4 stmts, 0 branches — **100%**
- `app/routes/auth.py`: 25 stmts, 0 branches — **100%**
- `app/routes/bookings.py`: 18 stmts, 0 branches — **100%**
- `app/routes/events.py`: 54 stmts, 0 branches — **100%**
- `app/schemas.py`: 74 stmts, 12 branches — **100%**
- `app/services/bookings.py`: 50 stmts, 10 branches — **100%**
- `app/services/events.py`: 74 stmts, 22 branches — **100%**
- `app/services/login.py`: 27 stmts, 2 branches — **100%**
- `app/services/registration.py`: 29 stmts, 2 branches — **100%**
- `app/services/tokens.py`: 42 stmts, 10 branches — **100%**
- **Total**: **580/580 statements (100%)**, **74/74 branches (100%)**

### Domain Test Breakdown
1. **Security & Authorization** (`test_security_suite.py`: 5, `test_jwt_security.py`: 3, `test_login_security.py`: 2, `test_registration_security.py`: 3, `test_upcoming_event_security.py`: 2, `test_role_security_regressions.py`: 8, plus endpoint auth/role tests across auth/events/bookings suites): All unauthenticated, malformed/expired/tampered JWT, role-claim forgery, privilege-escalation, SQL-injection filter probing, IDOR cross-user history/cancellation attempts, and secret non-exposure checks passed.
2. **Concurrency & Database Consistency** (`test_concurrency_suite.py`: 4, plus concurrent reservation/cancellation/seat-addition tests in `test_ticket_booking.py`, `test_booking_cancellation.py`, `test_admin_seat_management.py`): Multi-threaded SQLite write contention over last seats, concurrent duplicate cancellations, simultaneous admin seat additions + bookings, and forced trigger rollback checks all passed with zero overbooking and zero lost updates.
3. **End-to-End Integration & Restart Persistence**:
   - Backend persistence across engine disposal/reopen (`test_system_e2e_persistence.py`: 3 passed).
   - Full browser E2E (`frontend/e2e/eventhub.e2e.spec.js`: 1 passed in `4.973s`) exercising real React/Vite UI, real FastAPI CORS/REST API, and isolated persistent SQLite across Admin Create Event -> Add Seats -> Attendee Register/Login -> Search/Filter -> Book Ticket -> My Bookings -> Cancel Booking -> Admin Delete & Event Booking Conflict (409).
4. **Accessibility & Responsive Design** (`tests/unit/uiAccessibilityRed.test.jsx`: 4 passed; `frontend/e2e/uiAccessibilityAndResponsive.spec.js`: 5 passed):
   - Zero `@axe-core/playwright` WCAG 2.1 AA violations on Login, Events Dashboard, Booking Dialog, My Bookings, and Admin Console.
   - Keyboard navigation (skip link, `Tab` / `Shift+Tab` modal focus trapping, `Escape` closing and focus restoration).
   - Zero horizontal document or admin-table overflow across desktop (`1440x900`), tablet (`768x1024`), and mobile (`390x844`), >=44px mobile touch targets, and `prefers-reduced-motion` transition enforcement (`<= 0.01s`).

---

## 4. Known Limitations

1. **Automated vs. Manual Screen-Reader Audits**: Automated Axe-core + Playwright tests verify DOM roles, labels, landmarks, static contrast, focus trapping, and overflow, but do not replace live testing with assistive technologies (NVDA, JAWS, VoiceOver) or manual contrast inspection over every translucent backdrop state.
2. **Local SQLite Concurrency Scope**: SQLite serializes writes at the database file level cleanly for single-node deployments via atomic conditional SQL `UPDATE ... RETURNING` statements; multi-node horizontal scaling would require switching `DATABASE_URL` to a client/server database (e.g., PostgreSQL) and adjusting dialect-specific SQLite error code handling.
3. **Frontend Main Entry Point**: `frontend/src/main.jsx` (`1` statement) mounts React onto `#root` at runtime and is excluded from JSDOM unit mounting (`App.test.jsx` mounts `<App />`), while being exercised end-to-end in Playwright Chrome tests.

---

## 5. Preserved Phase History

All phase-by-phase RED, GREEN, and REFACTOR markdown summaries, JUnit XMLs, and coverage artifacts from Phase 1 (`phase-01-setup.md`) through Phase 23 (`phase-23-refactor.md`) remain intact in [`reports/`](README.md).
