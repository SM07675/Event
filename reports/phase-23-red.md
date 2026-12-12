# Phase 23 RED — UI/UX, Responsive Design & Accessibility Audit

Verified Phase 22 RED (`079cead`), GREEN (`af6b748`), and REFACTOR (`ea8f966`) commits in Git history, each with `Author: Sarvesh <sarveshm4444@gmail.com>` and `Co-authored-by: Gemini (Antigravity) <AI@users.noreply.github.com>`. All application source files remained unmodified during Phase 23 RED (`git diff --exit-code ea8f966 -- backend frontend/src` and `git diff --check` exited `0`).

## Discovered UI/UX, Responsive Design & Accessibility Issues

Inspected all 10 EventHub views and dialogs at Desktop (`1440x900`), Tablet (`768x1024`), and Mobile (`390x844`) viewports with `@axe-core/playwright` and DOM geometry checks:

1. **WCAG AA Color Contrast Violation (Serious — `axe-core` `color-contrast`):** `EventCard.jsx` ("Ticket Price") and `BookingCard.jsx` ("Original Total") use `text-slate-400` (`#90a1b9`) on `#ffffff`, yielding **2.63:1** contrast against the **4.5:1** WCAG 2 AA threshold.
2. **Missing Skip-to-Main-Content Landmark Navigation:** `App.jsx` lacks an accessible skip link (`<a href="#main-content">Skip to main content</a>`) and `<main id="main-content" tabIndex={-1}>` landmark target for keyboard-only users.
3. **Modal Dialog Keyboard Focus Escape:** `ModalDialog.jsx` restores focus on close and supports `Escape`, but fails to trap `Tab` / `Shift+Tab` inside `[role="dialog"]` (`Tab step 4` escaped into background navbar links).
4. **Mobile Admin Table Horizontal Overflow (`390x844`):** As confirmed in `reports/screenshots/before/admin-mobile.png` and Playwright scroll measurement (`scrollWidth > clientWidth`), the 6-column admin events `<table>` clips Price, Available Seats, and all action buttons (`Add seats`, `Edit`, `Delete`) off-screen horizontally on narrow viewports.
5. **Sub-44px Touch Targets:** `QuantitySelector.jsx` stepper buttons (`h-10 w-10`, `40px`) and `BookingDialog.jsx` dismiss button (`p-1.5`, `<44px`) fall below 44x44px comfortable mobile touch targets.
6. **Visual Polish Opportunity:** Upgrading surfaces across `Navbar`, auth cards, event/booking cards, filter panel, skeleton loaders, admin console, and modals with cohesive subtle Apple-inspired frosted liquid-glass surfaces (`backdrop-blur-xl`, translucent borders, refined shadows, hover depth, and crisp spacing) while preserving `prefers-reduced-motion: reduce`.

## New RED Test Suites

- `frontend/tests/unit/uiAccessibilityRed.test.jsx`: 3 Vitest unit contracts asserting `#main-content` skip link, `ModalDialog` `Tab`/`Shift+Tab` focus trap, `h-11 w-11` (`>=44px`) touch targets on `QuantitySelector`, and non-`text-slate-400` high-contrast card labels.
- `frontend/e2e/uiAccessibilityAndResponsive.spec.js`: Real-browser Chrome Playwright suite capturing 13 before-improvement screenshots, executing `AxeBuilder` WCAG 2.1 AA audits across Login, Events, Booking Dialog, My Bookings, and Admin Console, testing modal `Tab`/`Shift+Tab` focus trapping, measuring Desktop/Tablet/Mobile overflow & `>=44px` touch bounds, and verifying `prefers-reduced-motion: reduce`.

## Design Improvement Plan for Phase 23 GREEN

1. Add accessible skip-to-content navigation in `App.jsx` (`sr-only focus:not-sr-only`) targeting `<main id="main-content" tabIndex={-1}>`.
2. Upgrade `ModalDialog.jsx` with deterministic `Tab` / `Shift+Tab` focus trapping over visible focusable elements.
3. Fix WCAG color contrast in `EventCard.jsx` and `BookingCard.jsx` (`text-slate-600` instead of `text-slate-400`), and expand `QuantitySelector.jsx` / `BookingDialog.jsx` dismiss controls & admin actions to touch-friendly `>=44px` (`h-11 w-11` / `min-h-11`) sizing on mobile.
4. Make `AdminDashboard.jsx` & `AdminEventTableRow.jsx` transform single `<tr>` elements cleanly into stacked zero-overflow cards below `md` (`block md:table-row`) while keeping crisp table layout on tablet/desktop and maintaining single-node DOM identity.
5. Apply subtle Apple-inspired liquid glass styling in `index.css`, `Navbar.jsx`, `AuthForm.jsx`, `EventCard.jsx`, `BookingCard.jsx`, `EventFilterBar.jsx`, `ModalDialog.jsx`, and `CardSkeletonGrid.jsx` with `prefers-reduced-motion: reduce` intact.

## Actual RED Test Results

- **Backend suite (`pytest -q --junitxml=../reports/phase-23-red-backend-junit.xml`):** **390 passed**, 0 failed, 0 skipped (2 existing warnings) in `60.28s`.
- **Frontend Vitest suite (`vitest run --coverage --reporter=default --reporter=junit --outputFile.junit=coverage/phase-23-red-frontend-junit.xml`):** **90 collected — 87 existing passed, 3 expected failures** (`uiAccessibilityRed.test.jsx`: 3 failed) in `9.97s` (JUnit: `tests="90" failures="3" errors="0" time="29.9814209"` at `2026-12-12T05:46:42.489Z`).
- **Playwright E2E, Axe & Responsive suite (`.\node_modules\.bin\playwright.cmd test`):** **6 collected — 3 passed, 3 expected failures** in `31.0s` (JUnit: `tests="6" failures="3" errors="0" time="30.978868"` at `2026-12-12T05:49:11.221Z`):
  - **Passed:** `eventhub.e2e.spec.js` (full flow), screenshot capture test (13 BEFORE images), and `prefers-reduced-motion: reduce` check.
  - **Expected Failures:** WCAG Axe audit + skip link (`color-contrast` 2.63:1 ratio), `ModalDialog` `Tab` focus escape (`Tab step 4 escaped modal dialog`), and mobile admin table horizontal overflow (`390x844`).

## Before-Improvement Screenshots (`reports/screenshots/before/`)
`login-desktop.png`, `login-mobile.png`, `register-desktop.png`, `events-desktop.png`, `events-tablet.png`, `events-mobile.png`, `booking-dialog-desktop.png`, `bookings-desktop.png`, `cancel-dialog-desktop.png`, `admin-desktop.png`, `admin-mobile.png`, `admin-event-dialog-desktop.png`, `admin-seats-dialog-desktop.png`.

## Archived Reports & Verification Hashes
- `reports/phase-23-red-backend-junit.xml`
- `reports/phase-23-red-frontend-junit.xml` (SHA-256: `851BE5C4E204BE4F15F4C83E5B2CBF4432A95B0AA89BAC1C70BF545C6E6D0DAF`)
- `reports/phase-23-red-e2e-junit.xml` (SHA-256: `0669F2C6AE6895C2EB2AA1D98EC6294DDC40B4A54536D713FF0578B08FF1C35E`)
