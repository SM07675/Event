# Phase 19 RED — Ticket booking interface

Verified Phase 18 RED `1eed200`, GREEN `4da9c21`, and REFACTOR `10fc71f`, including their mandatory `Gemini (Antigravity)` AI co-author trailers. Prior to Phase 19 RED, the baseline backend suite (`pytest -q`) passed **378/378** tests in 54.14 seconds, and the baseline frontend suite (`npm test`) passed **47/47** tests across 5 files in 5.79 seconds.

The 11 new integration tests in `frontend/tests/integration/ticketBooking.test.jsx` render `<App />` via `renderApp()` against `jsdom` and mocked `fetch` boundaries aligned with `POST /api/events/:id/book` (`{"tickets": N}`):

- **Booking button & availability states:** Verifies an enabled `Book` button on available upcoming events and disabled booking controls on sold-out (`available_seats === 0`) and already-started (`date_time` in the past) events.
- **Accessible dialog & quantity controls:** Verifies `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, default quantity of `1`, increment/decrement controls, unit/total price calculation (`unit_price * tickets`), and closing via `Cancel` or `Escape` without calling the API.
- **Validation & submission lifecycle:** Rejects `0`, negative, fractional, and above-available-seat quantities client-side without issuing `POST /api/events/:id/book`; verifies `POST /api/events/:id/book` payload (`{"tickets": 2}`), loading/disabled states, duplicate submission prevention, confirmation banner (`201` booking ID and authoritative `total_price`), and updated `available_seats` on the event card.
- **Error & session handling:** Verifies `409` concurrent insufficient-seat/started conflicts, `401` expired/invalid JWT session clearing and `/login` redirect, network `TypeError`, and `500` server errors inside the booking dialog.

## Complete frontend & backend suites

```powershell
Set-Location -LiteralPath 'D:\EventHub-fresh\frontend'
.\node_modules\.bin\vitest.cmd run --reporter=default --reporter=junit --outputFile.junit=coverage/phase-19-red-junit.xml
```

**58 collected: 47 existing passed (`App.test.jsx`: 2, `authComponents.test.jsx`: 5, `eventsDashboardRegressions.test.jsx`: 5, `auth.test.jsx`: 19, `eventsDashboard.test.jsx`: 16), 11 expected failures (`ticketBooking.test.jsx`), zero errors, zero skips.** Vitest reported 7.51 seconds total (test execution 8.61s across threads). JUnit recorded `tests="58" failures="11" errors="0" time="8.605663"` (`2026-12-12T04:48:35.583Z`).

All 11 failures came from `frontend/tests/integration/ticketBooking.test.jsx` because `EventCard.jsx` and `EventsDashboard.jsx` do not yet render the booking button or booking dialog. Backend regression tests (**378 passed**) and all existing frontend tests (**47 passed**) remain unmodified (`git diff --exit-code 10fc71f -- backend frontend/src frontend/tests/unit frontend/tests/integration/auth.test.jsx frontend/tests/integration/eventsDashboard.test.jsx` and `git diff --check` exited 0). The archived [JUnit report](phase-19-red-junit.xml) matches `frontend/coverage/phase-19-red-junit.xml` byte for byte. Pre-existing untracked files (`frontend/package-lock.json` and `reports/phase-02-03-reverification.md`) remain untouched, and original AI conversation exports in `prompts/` remain pending before submission.
