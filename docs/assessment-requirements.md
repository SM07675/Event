# Assessment requirements and traceability

Source: Incubyte TDD Kata: Event Ticket Booking System, attached four-page assessment specification. This is a planning checklist, not evidence of completion.

## API scope

| Method | Path | Access | Phase |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Public | 4 |
| POST | `/api/auth/login` | Public | 5–6 |
| POST | `/api/events` | Admin | 8 |
| GET | `/api/events` | Authenticated | 9 |
| GET | `/api/events/search` | Authenticated | 10 |
| PUT | `/api/events/:id` | Admin | 11 |
| DELETE | `/api/events/:id` | Admin | 12 |
| POST | `/api/events/:id/book` | Authenticated | 13 |
| GET | `/api/bookings/me` | Authenticated, own bookings | 14 |
| POST | `/api/bookings/:id/cancel` | Booking owner | 15 |
| POST | `/api/events/:id/add-seats` | Admin | 16 |

All eleven endpoints are pending. Registration and login are public; event and booking operations require authentication. The role and ownership rules apply in addition to authentication.

## Acceptance rules to drive future tests

- Every event has an ID, unique event code, name, venue, category, date and time, ticket price, and available seat count. Duplicate event codes on both create and update are rejected clearly.
- Upcoming events can be listed and searched by name, venue, category, date range and price range.
- Booking requests accept a whole-number ticket count of at least one, no more than available seats. Reject invalid counts without changing seat availability. Reject bookings after an event has started.
- Each successful booking persists its user, event, ticket count, total price at booking time, booking timestamp, and confirmed/cancelled status.
- Only the owner may cancel a confirmed booking, before the event starts. Cancellation restores seats atomically and cannot be repeated.
- Admin-only seat additions and event management must enforce authorization server-side. Booking and cancellation must use atomic transactions and withstand concurrency without overbooking.
- SQLite is file-backed; test fixtures must be isolated from the application's persistent data.
- The SPA includes registration, login, upcoming events, filters, ticket quantity selection, a disabled Book button for sold-out or started events, My Bookings with valid cancellation actions, and admin event and seat forms. It must be responsive and accessible.

## TDD and submission checklist

- [x] Fresh, previously uncommitted Git repository inspected.
- [ ] Genuine RED tests run and committed, then minimal GREEN implementation run and committed for each feature; separately commit meaningful refactors after passing suites.
- [ ] Pytest backend and Vitest/React Testing Library frontend test infrastructure (configured in Phase 2; three backend fixture cases passed; full suite, frontend and coverage verification blocked by unavailable dependencies).
- [ ] All API, validation, authorization, persistence, concurrency and UI acceptance rules tested.
- [ ] Actual test and coverage reports committed (not fabricated).
- [ ] README includes verified backend/frontend installation, final application screenshots and detailed My AI Usage section.
- [ ] Original, complete AI conversations or public share links for every assessment session in root `prompts/`.
- [ ] Every AI-assisted commit includes a descriptive message, two empty lines, and the required `Co-authored-by: AI Tool Name <AI@users.noreply.github.com>` trailer.
- [ ] First commit is after assessment receipt and history demonstrates original work, with no artificial dates or rewritten TDD evidence.
- [ ] Submit either a public GitHub repository link or verified Git bundle (`git bundle create <your-full-name>.bundle --all`, then `git bundle verify <your-full-name>.bundle`). No uncommitted changes are included in a bundle.
- [ ] Optional live deployment, if desired.
