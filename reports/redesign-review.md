# EventHub redesign and regression review

12 December 2026 | Working tree based on `1261531` | Submission on hold

## Verified results

All 506 test cases passed. The three JUnit files were parsed and contained no failures, errors or skipped tests.

| Suite | Passed | Elapsed | Evidence |
| --- | ---: | ---: | --- |
| Pytest | 397 | 38.26 s | [JUnit](redesign-backend-junit.xml), [coverage](redesign-backend-coverage.xml) |
| Vitest and React Testing Library | 102 | 13.45 s | [JUnit](redesign-frontend-junit.xml), [coverage](redesign-frontend-coverage.json) |
| Playwright with Chrome | 7 | 23.0 s | [JUnit](redesign-e2e-junit.xml), [17 screenshots](../screenshots/README.md) |

Backend coverage reached 594/594 lines and 76/76 branches. Frontend coverage reached 777/783 lines (99.23%), 603/649 branches (92.91%), 793/799 statements (99.24%) and 187/188 functions (99.46%). Vite built 62 modules in 1.77 seconds. Compressed sizes were 84.20 kB of JavaScript and 8.74 kB of CSS.

## What changed

- A conditional SQLite update accepts the largest valid seat total and returns HTTP 409 if an addition would exceed that limit. The failed write leaves capacity unchanged.
- Dates that overflow during UTC conversion now receive HTTP 422. Event edits retain seconds and reuse the original timestamp on unrelated edits. Inclusive search now covers the last microsecond of the selected day.
- Upcoming and filtered events appear in chronological order, with IDs breaking ties.
- The frontend rejects quantities that JavaScript cannot represent exactly. Integer cents preserve large estimated and saved totals. A regression case previously displayed $9,999,999,999,990,000.00 in place of $9,999,999,999,989,999.99.
- Password validation counts Unicode code points consistently with the API. Screen readers can read the registration password hint.
- The new ticket mark, illustrated login screen, card artwork, dashboards, filters, table, dialogs and mobile layouts share a navy and cobalt palette. Mobile users can collapse filters without clearing their inputs.

## Verification scope

The starting runs passed 393 backend and 94 frontend tests. Targeted pre-fix runs reproduced three API failures, four frontend boundary failures, two missing UI capabilities, one ordering failure and two price precision failures. A new browser test then verified the mobile search flow at 320 px. During integration, ten tests detected ambiguous search button names. The new toggle is now called Event filters. Existing assertions remain intact.

Live Chrome tests used the real API with isolated SQLite data. They exercised authentication, admin writes, booking, cancellation, reloads, keyboard focus, reduced motion, mobile sizing and automated axe checks. Backend tests include JWT validation, ownership, permissions, rollback and concurrency. No tracked .env, .db, .pem or .key files were found. Git integrity and pip check passed. npm audit was offline, so current vulnerability advisories remain unverified. Manual screen reader testing and cross-browser verification remain open. Pytest emitted a TestClient deprecation warning and a key length warning in a negative JWT test. Playwright reported conflicting terminal color settings.

## Git and submission

The repository contained 69 commits, including 42 with ChatGPT co-author trailers and 27 with Gemini co-author trailers. Git denied creation of .git/index.lock before implementation. No commit was recorded for these edits. The following commands commit current work in scoped groups, without claiming prior RED commits. The commands omit ChatGPT co-author trailers. The assessment compliance checklist records AI co-authorship as a submission requirement. The unrelated frontend lockfile and earlier reverification note stay outside the commits. No push is included. Original ChatGPT and Codex exports remain pending in the [archive inventory](../prompts/README.md).

```powershell
Set-Location -LiteralPath 'D:\EventHub-fresh'
git diff --cached --quiet
if ($LASTEXITCODE -ne 0) { throw 'Review previously staged changes first' }
function Save-EventHubRevision([string]$Title, [string[]]$Files) {
    git add -- $Files
    if ($LASTEXITCODE -ne 0) { throw 'Staging failed' }
    git diff --cached --stat
    git commit -m $Title
    if ($LASTEXITCODE -ne 0) { throw 'Commit failed' }
}
Save-EventHubRevision 'test: cover event boundaries, exact totals, mobile filters and accessibility' @(
    'backend/tests/integration/test_admin_seat_management.py', 'backend/tests/integration/test_event_order.py',
    'frontend/tests/unit/eventBoundaries.test.js', 'frontend/tests/unit/workspace.test.jsx'
)
Save-EventHubRevision 'fix: guard event capacity and UTC boundaries and preserve decimal totals' @(
    'backend/app/routes/events.py', 'backend/app/services/events.py', 'backend/app/schemas.py',
    'frontend/src/components/AdminEventFormDialog.jsx', 'frontend/src/services/eventsApi.js',
    'frontend/src/utils/adminEventValidation.js', 'frontend/src/utils/authValidation.js',
    'frontend/src/utils/bookingValidation.js'
)
Save-EventHubRevision 'feat(ui): refresh ticketing and admin views and verify mobile search' @(
    'frontend/src/App.jsx', 'frontend/src/components', 'frontend/src/index.css', 'frontend/src/festival.svg',
    'frontend/e2e/eventhub.e2e.spec.js', 'frontend/e2e/uiAccessibilityAndResponsive.spec.js', 'frontend/e2e/screenshots.js'
)
Save-EventHubRevision 'docs: refresh application gallery and record verified redesign results' @(
    'README.md', 'screenshots', 'reports/final-test-report.md', 'reports/redesign-*'
)
git log -4 --format=full
git status --short
```
