# Phase 8 - Administrator event creation RED

Date: 2026-12-11. Repository: `D:\EventHub-fresh`, branch `main`.

## Baseline

Verified `b6b5a7e` (role authorization RED), `4345add` (admin provisioning RED), `764043b` (GREEN) and `76dc8c5` (REFACTOR), with required AI trailers. The committed Phase 7 REFACTOR report records 154 successful tests and 100% line/branch coverage. The fresh complete Phase 8 RED run below also confirms all 154 previous tests pass unchanged.

## New acceptance tests

Only `backend/tests/integration/test_event_creation.py` was added. The contracts exercise the real `POST /api/events` route, actual signed JWTs, trusted database roles and isolated file-backed SQLite. No event management model, route, schema or service was implemented.

| Category | Test cases |
| --- | ---: |
| OpenAPI POST route | 1 |
| Successful admin creation, all fields, persistent row | 1 |
| Unique server-generated IDs | 1 |
| Duplicate code (409), original remains unchanged | 1 |
| Each required field omitted (422) | 7 |
| Invalid values (422): text, date/time, price and seats | 19 |
| Zero-price and zero-seat boundaries | 2 |
| Client-supplied ID rejected (422) | 1 |
| Regular user and role-header privilege injection (403) | 2 |
| Missing or invalid token (401 with Bearer challenge) | 2 |
| **Total** | **37** |

The API contract uses `event_code`, `name`, `venue`, `category`, `date_time` (ISO 8601), `ticket_price` and `available_seats`, with generated `id` in the response. A successful creation returns 201. Duplicate codes return 409; invalid or missing input returns 422. Zero price and zero availability are permitted (free and sold-out events); negative prices, negative/fractional/boolean seats and non-finite prices are rejected. Unauthorized and invalid requests must not persist an event. Date/time fixtures use a future relative date to avoid becoming stale. Tests verify committed rows via an independent SQLite engine.

## Actual test evidence

The agent collected 191 tests in 1.08 seconds. An independently executable subset recorded **58 passed, 1 failed** in 2.87 seconds; the sole failure was `test_event_creation_endpoint_is_documented_in_openapi`, with `AssertionError: POST /api/events is not implemented`. Full HTTP tests require developer PowerShell due to the previously verified Windows asyncio socketpair restriction in the agent environment.

The developer ran the complete suite in the normal PowerShell environment:

```powershell
cd D:\EventHub-fresh\backend
.\.venv\Scripts\python.exe -m pytest -v --tb=short --junitxml=coverage/phase-08-red-full.xml
```

Actual JUnit timestamp: `2026-12-11T22:21:49.245607+05:30`; elapsed time 9.629 seconds.

| Metric | Result |
| --- | ---: |
| Collected | 191 |
| Previous tests passed | **154** |
| New expected failures | **37** |
| Unexpected errors | 0 |
| Skipped | 0 |

Every failure belongs to the new event test module. One fails because the route is not documented in OpenAPI; the other 36 receive HTTP 404 Not Found instead of their prescribed 201, 422, 403 or 401 status (the duplicate conflict test fails on its initial creation prerequisite). No test collection or fixture errors occurred. This is genuine RED evidence of the missing feature, not fabricated or deliberately failing tests.

`git diff --exit-code 76dc8c5 -- backend/app backend/tests` returned zero: all previously committed application files and tests are unchanged. The new test module is the only backend change. The complete [JUnit report](phase-08-red-junit.xml) was copied byte-for-byte from the actual run; SHA-256 matched `5EBA9D29790D3B5C6F19A7CCF249DFD1AD83DD810A335534405F65EF651103F6`.

## Commit boundary and AI transparency

RED scope comprises the new test module and these two evidence files only. Unrelated frontend lockfile and older verification report remain excluded. Original complete AI conversation exports remain outstanding; no artificial transcripts or history were created. Required trailer: `Co-authored-by: ChatGPT <AI@users.noreply.github.com>`.

Stop after RED. Do not implement event creation until separately authorized for GREEN; no Phase 9 work is included.
