# EventHub — Development Prompt Collection

## Project Information

- Project: EventHub — Event Ticket Booking System
- Developer: Sarvesh Mahajan
- Assessment: Incubyte TDD Kata
- AI tools: ChatGPT, ChatGPT Codex and Gemini in Antigravity
- Development approach: Test-Driven Development
- Project directory: D:\EventHub-fresh

This document is a rewritten reference of the development instructions and workflow used for EventHub. It is not a verbatim conversation export or a replacement for original AI conversation history.

---

# Initial Project Instructions

## Prompt 1 — Understand the Assessment

Read the assessment PDF completely and explain what we need to build. Identify all the mandatory requirements, backend APIs, frontend features, business rules and submission guidelines.

Help me understand the project before we start writing code. Make sure we do not miss any important requirements.

## Prompt 2 — Select the Technology Stack

Suggest a suitable technology stack for this event ticket booking system.

I want to use Python and FastAPI for the backend, React and Tailwind CSS for the frontend, SQLAlchemy for database operations and SQLite for persistent storage.

Use Pytest for backend testing and Vitest with React Testing Library for frontend testing.

Keep the architecture simple, professional and easy to explain during an interview.

## Prompt 3 — Create the Development Roadmap

Divide the complete project into smaller development phases.

I want to develop one feature at a time using the Red-Green-Refactor TDD approach.

Include testing, implementation, refactoring, documentation, Git commits and final assessment verification in the roadmap.

Make sure every requirement from the assessment is covered.

## Prompt 4 — Common Development Instructions

Work only inside D:\EventHub-fresh. Do not access or reuse the old EventHub repository.

For every feature, first write the tests, run them and verify the expected failures. Commit the RED stage before writing the implementation.

After that, implement the feature, run all the tests and commit the GREEN stage separately.

Finally, review and improve the implementation during REFACTOR.

Do not remove or weaken existing tests. Do not create fake test results, commits or development history.

Maintain the required AI co-authorship in every AI-assisted commit. Preserve the original AI conversations and generate actual test reports.

Complete only the phase and stage I request.

---

# Phase 1 — Project Initialization

## Setup

Create a fresh project called EventHub inside D:\EventHub-fresh.

Initialize Git using the main branch and prepare the backend, frontend, prompts, reports and screenshots folders.

Create the initial README and .gitignore files.

Set up the required Python and React project structure without implementing business functionality.

Verify the setup and create the initial Git commit.

---

# Phase 2 — Testing Infrastructure

## RED

Set up the backend and frontend testing environments.

Write initial smoke tests to verify that the testing infrastructure can detect missing functionality and report failures correctly.

## GREEN

Configure Pytest, Vitest and React Testing Library properly.

Implement only the minimum application setup needed to make the initial tests pass.

Run both testing environments and verify the results.

## REFACTOR

Review the testing configuration and folder structure.

Create reusable test helpers and fixtures wherever necessary. Make sure tests can run independently without affecting application data.

---

# Phase 3 — Database Configuration

## RED

Write tests for the database connection, SQLAlchemy configuration, session management and database persistence.

Use an isolated database for testing. Verify the expected failures before implementation.

## GREEN

Implement the SQLite database configuration using SQLAlchemy.

Set up the database engine, sessions, models and initialization process according to the existing architecture.

Make sure application data is stored persistently rather than only in memory.

## REFACTOR

Review the database implementation for proper session handling, resource cleanup, transaction management and maintainability.

Run the complete backend test suite and verify database persistence.

---

# Phase 4 — User Registration

## RED

Write tests for the user registration endpoint.

Cover successful registration, duplicate emails, invalid email addresses, missing fields, invalid passwords and password hashing.

Ensure a regular user cannot register themselves as an administrator.

## GREEN

Implement POST /api/auth/register.

Validate the registration details, securely hash passwords using Argon2id and store the user in SQLite.

Handle duplicate emails and invalid registration requests properly.

## REFACTOR

Review registration validation, password security, database operations and error handling.

Improve the code without changing existing functionality. Run all tests again.

---

# Phase 5 — User Login

## RED

Write tests for user login.

Cover correct credentials, incorrect passwords, nonexistent accounts, invalid input and successful authentication.

Make sure passwords and password hashes are never exposed in API responses.

## GREEN

Implement POST /api/auth/login.

Validate user credentials using the existing password hashing system and return the authentication token according to the API contract.

Provide meaningful errors for unsuccessful login attempts.

## REFACTOR

Review the authentication implementation.

Improve reusable authentication helpers, error handling and security while preserving the existing API behavior.

---

# Phase 6 — JWT Authentication

## RED

Write tests for JWT authentication.

Cover valid tokens, missing tokens, expired tokens, invalid signatures, manipulated tokens and protected endpoint access.

## GREEN

Implement JWT token generation and validation.

Configure token expiration and protect the required API endpoints.

Read the JWT secret from environment configuration instead of hardcoding it.

## REFACTOR

Review token validation, expiration handling and authentication dependencies.

Ensure sensitive information is protected and authentication failures return appropriate responses.

---

# Phase 7 — Role-Based Authorization

## RED

Write tests for regular user and administrator permissions.

Verify that regular users cannot access admin-only operations or assign themselves administrator privileges.

## GREEN

Implement role-based authorization using the existing authentication system.

Create reusable authorization dependencies for admin-only endpoints.

Keep authorization checks on the backend.

## REFACTOR

Review the role-based access implementation and remove duplicated permission checks.

Test unauthorized access and privilege escalation attempts.

---

# Phase 8 — Admin Event Creation

## RED

Write tests for creating events.

Cover all mandatory event fields, duplicate event codes, invalid prices, invalid seat quantities, missing data and unauthorized requests.

## GREEN

Implement POST /api/events.

Allow authenticated administrators to create events with a unique event code, name, venue, category, date, time, ticket price and available seats.

Store the event in the database.

## REFACTOR

Review event creation validation, database operations and error handling.

Make the implementation reusable and maintainable without changing the business rules.

---

# Phase 9 — Upcoming Event Listing

## RED

Write tests for retrieving upcoming events.

Verify that upcoming events are returned correctly, past events are excluded and an empty database returns an appropriate response.

Test authentication requirements.

## GREEN

Implement GET /api/events.

Retrieve upcoming events from SQLite and return all required event information.

Follow the existing response format.

## REFACTOR

Review date filtering, database query efficiency and response formatting.

Make sure the application handles empty results and different event dates correctly.

---

# Phase 10 — Event Search and Filtering

## RED

Write tests for event searching and filtering.

Cover event name, venue, category, date range, price range, combined filters, invalid ranges and empty results.

## GREEN

Implement GET /api/events/search.

Allow users to search and filter upcoming events using the required search parameters.

Make sure multiple filters work together correctly.

## REFACTOR

Review the search implementation and optimize database queries.

Remove unnecessary duplication and verify all filtering combinations and edge cases.

---

# Phase 11 — Event Updating

## RED

Write tests for updating existing events.

Cover successful updates, invalid event IDs, duplicate event codes, invalid values and unauthorized requests.

## GREEN

Implement PUT /api/events/:id.

Allow administrators to update event details while maintaining unique event codes and proper validation.

Preserve existing booking information and historical booking prices.

## REFACTOR

Review the event update implementation.

Improve validation, transaction handling and reusable event management logic.

---

# Phase 12 — Event Deletion

## RED

Write tests for deleting events.

Cover successful deletion, nonexistent events, unauthorized requests and events associated with existing bookings.

## GREEN

Implement DELETE /api/events/:id.

Allow administrators to delete eligible events. Handle existing booking relationships safely according to the documented deletion policy.

Do not silently remove booking history.

## REFACTOR

Review event deletion, database relationships and transaction handling.

Make sure failed deletion requests do not affect existing records.

---

# Phase 13 — Ticket Booking

## RED

Write tests for booking tickets.

Cover successful booking, seat deduction, insufficient seats, sold-out events, past events, invalid ticket quantities and concurrent booking requests.

Verify that failed bookings never change available seats or create invalid booking records.

## GREEN

Implement POST /api/events/:id/book.

Allow authenticated users to book available tickets.

Store the user, event, ticket quantity, original total price, booking timestamp and confirmed status.

Use atomic database transactions to prevent overbooking.

## REFACTOR

Review the ticket booking implementation.

Improve transaction safety, price calculation, concurrency handling, validation and code readability.

Make sure successful bookings deduct the correct number of seats and failed bookings leave the database unchanged.

---

# Phase 14 — User Booking History

## RED

Write tests for retrieving the logged-in user's bookings.

Cover multiple bookings, empty booking history, booking details, original prices, booking status and unauthorized requests.

Verify that users cannot view another user's bookings.

## GREEN

Implement GET /api/bookings/me.

Return only the authenticated user's bookings, including event details, ticket quantity, original total price, booking timestamp and booking status.

## REFACTOR

Review booking ownership, user data isolation, query efficiency and response consistency.

Make sure historical booking prices remain unchanged when event prices are updated.

---

# Phase 15 — Booking Cancellation

## RED

Write tests for cancelling bookings.

Cover booking ownership, successful cancellation, exact seat restoration, repeated cancellation, past events and concurrent cancellation requests.

Make sure unsuccessful cancellation attempts do not modify booking records or seats.

## GREEN

Implement POST /api/bookings/:id/cancel.

Allow only the booking owner to cancel a confirmed booking before the event starts.

Change its status to cancelled and restore the exact number of booked seats.

Prevent double cancellation using atomic database transactions.

## REFACTOR

Review cancellation eligibility, ownership checks, seat restoration and transaction rollback.

Verify that concurrent requests cannot restore seats more than once.

Preserve the original booking details and price.

---

# AI Tool Transition

## Continue Development in Antigravity

I have reached the usage limit of ChatGPT Codex, so I am continuing development using Gemini in Antigravity.

The existing project is located at D:\EventHub-fresh.

Do not start a new project. Inspect the existing source code, tests, README, reports and Git history before making changes.

Continue using the same technology stack, architecture and TDD development process.

Verify the completion of Phase 15 before starting Phase 16.

Preserve all previous commits and AI co-authorship. Identify the actual AI tool in future commits and maintain the original conversation history.

---

# Phase 16 — Admin Seat Management

## RED

Write tests for adding seats to existing events.

Cover successful seat additions, sold-out events, invalid quantities, nonexistent events, unauthorized users and concurrent seat updates.

## GREEN

Implement POST /api/events/:id/add-seats.

Allow administrators to increase available seats using a positive whole number.

Use atomic database operations to prevent lost updates during concurrent requests.

## REFACTOR

Review seat management, authorization, input validation and transaction safety.

Verify that adding seats to sold-out events makes tickets available again.

Run the complete backend test suite and verify all mandatory backend requirements.

---

# Phase 17 — Frontend Registration and Login

## RED

Write frontend tests for registration, login, validation, authentication state, protected routes, role-based navigation, logout and API error handling.

## GREEN

Create the registration and login pages using React and Tailwind CSS.

Connect them to the existing authentication APIs.

Implement validation, secure session handling, loading states, password visibility controls, protected routes and role-based navigation.

Make the interface modern, clean and responsive.

## REFACTOR

Review the authentication components and API integration.

Improve reusable components, accessibility, session handling and responsive styling.

Run frontend and backend tests and verify the production build.

---

# Phase 18 — Event Dashboard and Search

## RED

Write tests for the event dashboard, event cards, searching, filtering, loading states, empty results and error handling.

## GREEN

Build the upcoming event dashboard and connect it to the existing backend.

Display event details using professional, reusable event cards.

Add search by name and filters for category, venue, date range and ticket price.

Use real database records rather than hardcoded events.

## REFACTOR

Review the dashboard components, filter handling and API requests.

Prevent outdated search results from replacing newer results.

Improve responsiveness, accessibility and component reusability.

---

# Phase 19 — Ticket Booking Interface

## RED

Write tests for the Book Ticket button, booking dialog, quantity selection, estimated price calculation, successful booking, insufficient seats and sold-out restrictions.

## GREEN

Implement the ticket booking interface.

Allow users to select ticket quantities, view the estimated total price and confirm a booking.

Update event availability after successful bookings.

Prevent duplicate submissions and handle booking errors properly.

## REFACTOR

Review quantity validation, price formatting, booking dialog accessibility and seat availability updates.

Make sure the backend remains responsible for actual booking confirmation, ticket prices and seat availability.

---

# Phase 20 — My Bookings and Cancellation

## RED

Write tests for the My Bookings page, booking details, confirmed and cancelled statuses, cancellation eligibility and confirmation dialogs.

## GREEN

Create the My Bookings page and connect it to the existing booking history API.

Allow users to cancel eligible bookings using a confirmation dialog.

Update booking status and refresh event availability after cancellation.

Keep cancelled bookings visible in the history.

## REFACTOR

Review the booking history and cancellation components.

Improve status indicators, loading states, responsiveness, error handling and accessibility.

Ensure historical prices and booking information remain unchanged.

---

# Phase 21 — Admin Dashboard

## RED

Write tests for the admin dashboard, event creation forms, editing, deletion, adding seats and unauthorized access.

Include invalid input, duplicate event codes and API failure scenarios.

## GREEN

Build a professional admin dashboard.

Allow administrators to create, edit and delete events and increase available seats.

Use actual backend data and provide suitable validation, confirmation dialogs and success or error messages.

Regular users must not have access to admin functionality.

## REFACTOR

Review the admin components, forms, tables and API integration.

Improve reusable components, role-based navigation, responsive design and accessibility.

Verify all mandatory frontend features against the assessment.

---

# Phase 22 — Integration and Security Testing

## RED

Review the complete application and identify missing integration, security, concurrency and end-to-end tests.

Test real user and admin workflows, authentication, booking, cancellation, database persistence and simultaneous requests.

Write failing regression tests for genuine defects. Do not deliberately break working functionality.

## GREEN

Review the actual test results and fix the discovered defects.

Focus on authentication, authorization, database consistency, overbooking prevention, frontend integration and application reliability.

Run all backend, frontend and end-to-end tests again.

## REFACTOR

Review the complete codebase for readability, maintainability, performance and unnecessary duplication.

Improve test fixtures and reusable components.

Verify application security, database persistence and production build.

Document actual test results and any remaining limitations.

---

# Phase 23 — UI Design and Accessibility

## RED

Inspect every application page and identify usability, responsiveness and accessibility issues.

Test mobile, tablet and desktop layouts, keyboard navigation, form labels, color contrast and dialog behavior.

Capture actual screenshots of the existing interface.

## GREEN

Improve the complete EventHub user interface.

I want the application to look like a professional ticket booking and event management platform, not a basic college project.

Use the design quality of products from companies such as Google, Microsoft and Apple as inspiration, without directly copying their interfaces.

Maintain consistent typography, colors, spacing, navigation, cards, tables and dialogs.

Use subtle glass effects and smooth transitions where appropriate.

Make sure the application works properly on mobile, tablet and desktop.

Do not sacrifice usability or performance for unnecessary visual effects.

## REFACTOR

Review the entire application design and remove visual inconsistencies.

Improve accessibility, responsive layouts, reusable styling and frontend performance.

Preserve all working functionality.

Run the complete tests and capture actual final screenshots.

---

# Phase 24 — Documentation and Test Reports

## Documentation

Prepare a complete README for EventHub.

Explain what the project does, its features, technology stack, architecture, database, APIs and installation process.

Include backend and frontend setup instructions, environment configuration, test commands and application screenshots.

Add the mandatory My AI Usage section and describe the actual contributions of ChatGPT, Codex and Gemini in Antigravity.

Run all tests and generate a consolidated report using real execution results.

Organize the original AI conversation exports and preserve all development evidence.

Do not fabricate documentation, screenshots, test results or conversation history.

---

# Phase 24.1 — Admin Account Setup

## Secure Administrator Configuration

The application needs a proper administrator account so I can test event management.

Inspect the existing administrator setup and improve it if necessary.

Allow me to create an administrator account securely through the terminal using my chosen email and password.

Use the existing Argon2id password hashing system.

Do not hardcode a default administrator password.

Preserve all existing users, events and bookings.

Verify role-based login, admin dashboard access and unauthorized access prevention.

Follow TDD for any new functionality or defects.

Update the README with the correct administrator creation command and login instructions.

---

# Phase 25 — Final Assessment Verification

## Final Compliance Audit

Completely check the project against the original Incubyte assessment PDF.

Verify all backend endpoints, frontend features, business rules, authentication, administrator permissions, booking functionality and database persistence.

Run the complete backend, frontend, integration, security, concurrency and end-to-end test suites.

Verify that the production build works.

Review the README, screenshots, reports, Git history and AI co-authorship.

Make sure the repository does not contain passwords, JWT secrets, sensitive environment files or personal database records.

Check whether another developer can install and run the application using only the README instructions.

If any genuine defects are found, fix them using proper TDD.

Create a final assessment compliance report and provide an honest submission readiness verdict.

Do not submit or publish the project without my approval.

---

# Additional Development and Troubleshooting Prompts

## Git Permission Problems

Check why Git cannot create the commit.

Do not continue to the next TDD stage until the current commit is completed and verified.

If you cannot resolve the permission issue, provide the exact PowerShell commands so I can complete the commit manually.

## Improve Test Quality

Review the existing test cases and identify important missing scenarios.

Add meaningful tests for edge cases, security, invalid input and database consistency.

Do not add unnecessary tests just to increase the test count or coverage percentage.

Use actual execution results in the reports.

## Application Startup Configuration

Check why EventHub is not starting properly.

Inspect the startup script, environment configuration, database setup and dependencies.

Provide the exact commands required to start both the frontend and backend.

Make sure the JWT secret is configured securely and never committed to Git.

## Complete Project Bug Review

Run the complete application and manually verify every major feature.

Check the frontend, backend, database and API integration.

Identify genuine bugs and fix them using proper TDD.

Provide a report explaining what was wrong, what was changed and how the fixes were verified.
