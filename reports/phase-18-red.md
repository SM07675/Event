# Phase 18 RED — Event dashboard, search, and filtering

Verified Phase 17 RED `a1bf402`, GREEN `3349b1b`, and REFACTOR `0268f20`, including their mandatory `Gemini (Antigravity)` AI co-author trailers. Prior to Phase 18 RED, the baseline backend suite (`pytest -q`) passed **378/378** tests in 54.18 seconds, and the baseline frontend suite (`npm test`) passed **26/26** tests across 3 files in 5.37 seconds.

The 16 new integration tests in `frontend/tests/integration/eventsDashboard.test.jsx` render `<App />` via `renderApp()` against `jsdom` and URL-aware `fetch` mocks matching `GET /api/events` and `GET /api/events/search`:

- **Dashboard fetch & event cards:** Verifies `GET /api/events` with `Authorization: Bearer <token>` on mount and renders each event in a reusable `<article>` card displaying `name`, `event_code`, `venue`, `category`, formatted date and time, `ticket_price`, and `available_seats`.
- **Search & filtering:** Verifies searching by `name`, filtering by `venue` and `category`, filtering by `start_date`/`end_date`, filtering by `min_price`/`max_price`, combining all filters in one `GET /api/events/search` call, and clearing all filters to restore the full upcoming list via `GET /api/events`.
- **Validation, states & resilience:** Verifies client-side rejection of reversed date ranges, reversed price ranges, and negative prices without calling search; sold-out indicator (`Sold out` / `0` seats); loading state; empty results message; network/`500` error handling; automatic session clearing and `/login` redirect on `401`; accessible labels/buttons; and navigation between `/events`, `/bookings`, `/admin`, and logout.

## Complete frontend & backend suites

```powershell
Set-Location -LiteralPath 'D:\EventHub-fresh\frontend'
.\node_modules\.bin\vitest.cmd run --reporter=default --reporter=junit --outputFile.junit=coverage/phase-18-red-junit.xml
```

**42 collected: 26 existing passed (`App.test.jsx`: 2, `authComponents.test.jsx`: 5, `auth.test.jsx`: 19), 16 expected failures (`eventsDashboard.test.jsx`), zero errors, zero skips.** Vitest reported 20.19 seconds total (test execution 19.09s). JUnit recorded `tests="42" failures="16" errors="0" time="19.0913015"` (`2026-12-12T04:36:27.661Z`).

All 16 failures came from `frontend/tests/integration/eventsDashboard.test.jsx` because `EventsWorkspace` in `frontend/src/components/DashboardViews.jsx` is still the Phase 17 placeholder shell and does not yet fetch `/api/events`, render event cards, or provide search/filter controls. Backend regression tests (**378 passed**) and all existing frontend tests (**26 passed**) remain unmodified (`git diff --exit-code 0268f20 -- backend frontend/src frontend/tests/unit frontend/tests/integration/auth.test.jsx` and `git diff --check` exited 0). The archived [JUnit report](phase-18-red-junit.xml) matches `frontend/coverage/phase-18-red-junit.xml` byte for byte. Pre-existing untracked files (`frontend/package-lock.json` and `reports/phase-02-03-reverification.md`) remain untouched, and original AI conversation exports in `prompts/` remain pending before submission.
