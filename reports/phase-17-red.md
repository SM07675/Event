# Phase 17 RED — Frontend authentication

Verified Phase 16 RED `c54771f`, GREEN `910b2a7`, and REFACTOR `4ef4aa6`, including their mandatory `Gemini (Antigravity)` AI co-author trailers. Prior to writing frontend auth tests, the baseline backend suite (`pytest -q`) passed **378/378** tests in 54.82 seconds, and the baseline frontend suite (`npm test` + `npm run build`) passed **2/2** shell tests and built cleanly.

The 19 new tests in `frontend/tests/integration/auth.test.jsx` render `<App />` via `renderApp()` against `jsdom` and mocked `fetch` boundaries aligned with the backend contracts (`POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`):

- **Form rendering & accessibility:** Verifies `/login` and `/register` form headings, accessible `<label>` associations, `type="password"` defaults, navigation links, `aria-invalid` / `aria-describedby` error bindings, and the password visibility toggle (`aria-pressed`) without clearing entered input.
- **Client validation matching backend rules:** Enforces required email/password fields, email format validation, and backend password length bounds (`12`–`128` characters for registration, `1`–`128` characters for login) without issuing API requests on invalid input.
- **API contracts & error handling:** Verifies `POST /api/auth/register` (`201` success, `409` duplicate email, `422` validation arrays), `POST /api/auth/login` (`200` JWT issuance, `401` invalid credentials), network failure (`TypeError`) and `500` server error alerts, loading/disabled submit states, duplicate submission prevention while pending, and never exposing passwords in the DOM or web storage.
- **Session, roles & protected routing:** Verifies JWT persistence and restoration via `GET /api/auth/me` (`Authorization: Bearer <token>`), automatic clearing and `/login` redirect on `401`, redirecting authenticated users away from `/login` and `/register`, regular user vs. `admin` role navigation derived solely from verified backend responses, protected `/events` and `/admin` routes, and full session clearing on logout.

## Complete frontend & backend suites

```powershell
Set-Location -LiteralPath 'D:\EventHub-fresh\frontend'
.\node_modules\.bin\vitest.cmd run --reporter=default --reporter=junit --outputFile.junit=coverage/phase-17-red-junit.xml
```

**21 collected: 2 existing passed (`tests/unit/App.test.jsx`), 19 expected failures (`tests/integration/auth.test.jsx`), zero errors, zero skips.** Vitest reported 5.07 seconds total (test execution 1.58s). JUnit recorded `tests="21" failures="19" errors="0" time="1.5823277"` (`2026-12-12T04:23:25.608Z`).

All 19 failures came from `frontend/tests/integration/auth.test.jsx` because `frontend/src/App.jsx` still renders only the Phase 1 setup shell (`"Project setup in progress."`) with no authentication forms, API client, session state, or routing. Backend tests (`378 passed`) and existing frontend unit tests (`2 passed`) remain untouched and passing, as confirmed by `git diff --exit-code 4ef4aa6 -- backend frontend/src frontend/tests/unit frontend/tests/helpers frontend/tests/setup.js` and `git diff --check`. The archived [JUnit report](phase-17-red-junit.xml) matches `frontend/coverage/phase-17-red-junit.xml` byte for byte. Pre-existing untracked files (`frontend/package-lock.json` and `reports/phase-02-03-reverification.md`) remain untouched, and original AI conversation exports in `prompts/` remain pending before submission.
