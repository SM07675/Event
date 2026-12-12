# Phase 21 RED — Admin Dashboard (Frontend)

Verified Phase 20 RED (`e4760d1`), GREEN (`b72113d`), and REFACTOR (`2feae43`) commits in Git history, each with `Author: Sarvesh <sarveshm4444@gmail.com>` and `Co-authored-by: Gemini (Antigravity) <AI@users.noreply.github.com>`. Prior to Phase 21 RED, the baseline backend suite (`pytest -q`) passed **378/378** tests (2 existing deprecation/key-length warnings) in 54.37s, and the baseline frontend suite (`npm test`) passed **74/74** tests across 9 files in 7.11s.

The 7 new integration tests in `frontend/tests/integration/adminDashboard.test.jsx` render `<App />` via `renderApp()` against `jsdom` and mocked `fetch` boundaries aligned with `GET /api/events`, `POST /api/events`, `PUT /api/events/:id`, `DELETE /api/events/:id`, and `POST /api/events/:id/add-seats`:

- **Admin authorization & event listing:** Verifies unauthenticated redirects to `/login` without API calls, regular `user` role permission blocks (`Insufficient permissions` / no creation controls), and authenticated `admin` rendering of existing events fetched from `GET /api/events`.
- **Event creation & validation:** Covers empty mandatory field rejection, negative price and fractional seat rejection before `POST /api/events`, `409` duplicate `event_code` error display, and `201` event creation with refreshed list and status feedback.
- **Event editing & deletion:** Covers prepopulated edit modal (`PUT /api/events/:id`) and `409` duplicate code handling, delete confirmation modal closing on `Cancel` or `Escape` without API calls, `409` deletion restriction error display, and `204` deletion refreshing the list.
- **Seat management & resilience:** Covers `POST /api/events/:id/add-seats` on sold-out/available events, rejecting `0`, `-5`, and `2.5` seat quantities client-side, loading and empty states, duplicate submission prevention, network error alerts, and `401` token clearing with `/login` redirect.

## Complete frontend & backend suites

```powershell
Set-Location -LiteralPath 'D:\EventHub-fresh\frontend'
.\node_modules\.bin\vitest.cmd run --reporter=default --reporter=junit --outputFile.junit=coverage/phase-21-red-junit.xml
```

**81 collected: 74 existing passed (`App.test.jsx`: 2, `authComponents.test.jsx`: 5, `eventsDashboardRegressions.test.jsx`: 5, `ticketBookingRegressions.test.jsx`: 3, `myBookingsRegressions.test.jsx`: 3, `auth.test.jsx`: 19, `eventsDashboard.test.jsx`: 16, `ticketBooking.test.jsx`: 11, `myBookings.test.jsx`: 10), 7 expected failures (`adminDashboard.test.jsx`), zero errors, zero skips.** Vitest reported `12.36s` total duration (`19.45s` test execution across threads). JUnit recorded `tests="81" failures="7" errors="0" time="19.4493126"` (`2026-12-12T05:10:14.082Z`).

All 7 failures came from `frontend/tests/integration/adminDashboard.test.jsx` because `AdminWorkspace` in `frontend/src/components/DashboardViews.jsx` is still the Phase 17 placeholder shell and does not yet fetch events or render create, edit, delete, or add-seats controls. Backend regression tests (**378 passed**) and all existing frontend tests (**74 passed**) remain unaffected (`git diff --exit-code 2feae43 -- backend frontend/src frontend/tests/unit frontend/tests/integration/auth.test.jsx frontend/tests/integration/eventsDashboard.test.jsx frontend/tests/integration/ticketBooking.test.jsx frontend/tests/integration/myBookings.test.jsx` and `git diff --check` exited `0`). The archived [JUnit report](phase-21-red-junit.xml) matches `frontend/coverage/phase-21-red-junit.xml` byte for byte (SHA-256: `1981C01CBE97317366AC740B18D75654BE0216B65AA83C377766344D7F9F6454`). Pre-existing untracked files (`frontend/package-lock.json` and `reports/phase-02-03-reverification.md`) remain untouched, and original AI conversation exports in `prompts/` remain pending before submission.
