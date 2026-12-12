# Phase 20 RED — My Bookings and cancellation interface

Verified Phase 19 RED `8d63a57` and GREEN `56acd35` in Git history, including their mandatory `Gemini (Antigravity)` AI co-author trailers. Phase 19 REFACTOR changes (`reports/phase-19-refactor.md`) are present and passing in the working tree and await their separate manual Git commit prior to committing Phase 20 RED. Prior to Phase 20 RED, the baseline backend suite (`pytest -q`) passed **378/378** tests in 53.83 seconds, and the baseline frontend suite (`npm test`) passed **61/61** tests across 7 files in 6.44 seconds.

The 10 new integration tests in `frontend/tests/integration/myBookings.test.jsx` render `<App />` via `renderApp()` against `jsdom` and mocked `fetch` boundaries aligned with `GET /api/bookings/me` and `POST /api/bookings/:id/cancel`:

- **Booking history & card details:** Verifies `GET /api/bookings/me` with `Authorization: Bearer <token>`, rendering multiple bookings with event `name`, `venue`, event date/time, booking `#id`, ticket quantity, original `total_price`, `booked_at` timestamp, `Confirmed` / `Cancelled` status badges, and empty-history messaging.
- **Eligibility & accessible cancellation dialog:** Enables `Cancel booking` only for confirmed upcoming bookings (disabling started or already-cancelled bookings), opens an accessible confirmation dialog (`role="dialog"`, `aria-modal="true"`, `aria-labelledby`), and closes cleanly via `Keep booking` or `Escape` without calling the cancel API.
- **Cancellation, seat refresh & resilience:** Verifies `POST /api/bookings/:id/cancel`, status update to `Cancelled` while preserving original `total_price` and ticket count, fresh `GET /api/events` seat availability when returning to `/events`, loading states and duplicate-cancellation prevention, `401` session clearing and `/login` redirect, and `409`/`500`/network error handling.

## Complete frontend & backend suites

```powershell
Set-Location -LiteralPath 'D:\EventHub-fresh\frontend'
.\node_modules\.bin\vitest.cmd run --reporter=default --reporter=junit --outputFile.junit=coverage/phase-20-red-junit.xml
```

**71 collected: 61 existing passed (`App.test.jsx`: 2, `authComponents.test.jsx`: 5, `eventsDashboardRegressions.test.jsx`: 5, `ticketBookingRegressions.test.jsx`: 3, `auth.test.jsx`: 19, `eventsDashboard.test.jsx`: 16, `ticketBooking.test.jsx`: 11), 10 expected failures (`myBookings.test.jsx`), zero errors, zero skips.** Vitest reported 14.82 seconds total (test execution 18.74s across threads). JUnit recorded `tests="71" failures="10" errors="0" time="18.7446634"` (`2026-12-12T04:58:58.323Z`).

All 10 failures came from `frontend/tests/integration/myBookings.test.jsx` because `BookingsWorkspace` in `frontend/src/components/DashboardViews.jsx` is still the Phase 17 placeholder shell and does not yet call `GET /api/bookings/me` or render booking cards and cancellation controls. Backend regression tests (**378 passed**) and all existing frontend tests (**61 passed**) remain unaffected (`git diff --exit-code 56acd35 -- backend` and `git diff --check` exited 0). The archived [JUnit report](phase-20-red-junit.xml) matches `frontend/coverage/phase-20-red-junit.xml` byte for byte. Pre-existing untracked files (`frontend/package-lock.json` and `reports/phase-02-03-reverification.md`) remain untouched, and original AI conversation exports in `prompts/` remain pending before submission.
