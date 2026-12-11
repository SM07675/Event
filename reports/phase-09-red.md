# Phase 9 - Upcoming event listing RED

Date: 2026-12-11. Repository: `D:\EventHub-fresh`, branch `main`.

## Baseline and scope

Verified Phase 8 RED `76b117c`, GREEN `7fb17f2` and REFACTOR `2e8fd5a`, with their required AI co-authorship trailers. The committed Phase 8 REFACTOR report records 206 passing tests and 100% measured line and branch coverage. The fresh complete RED run below also confirms all 206 previous cases pass.

Only `backend/tests/integration/test_upcoming_events.py` was added. It tests the real `GET /api/events` route, existing trusted account provisioning and JWT signing, and isolated file-backed SQLite with events seeded through the previously implemented creation service.

| Acceptance contract | Cases |
| --- | ---: |
| GET operation documented in OpenAPI | 1 |
| Both regular authenticated user and admin can retrieve multiple upcoming events | 2 |
| Past events excluded using full date and time, including recently started events | 1 |
| Empty database and past-only database return an empty JSON array | 2 |
| All event details returned (id, event_code, name, venue, category, date_time, ticket_price, available_seats) | 1 |
| Sold-out upcoming events remain visible | 1 |
| Missing token returns 401 with Bearer challenge | 1 |
| Malformed, expired and differently signed token each return 401 | 3 |
| **Total** | **12** |

The success contract is HTTP 200 and a JSON array, including an empty array rather than 404 when no upcoming events exist. Tests use relative UTC instants to avoid date-dependent fixtures and check the actual persisted accounts for invalid-token cases. No specific sorting, pagination, search or unrelated behavior is mandated by these tests.

## Actual execution results

The agent collected 218 tests in 1.10 seconds. A separately runnable subset recorded 74 passes and 1 expected failure in 3.33 seconds (the GET operation missing from OpenAPI). The complete HTTP-enabled suite was executed in the developer's normal PowerShell owing to the agent environment's established Windows asyncio socketpair/TestClient limitation:

```powershell
cd D:\EventHub-fresh\backend
.\.venv\Scripts\python.exe -m pytest -v --tb=short --junitxml=coverage/phase-09-red-full.xml
```

Actual JUnit timestamp: `2026-12-11T22:36:33.507455+05:30`; duration 11.263 seconds.

| Metric | Actual result |
| --- | ---: |
| Collected | 218 |
| Existing tests passed | **206** |
| New expected failures | **12** |
| Unexpected errors | 0 |
| Skipped | 0 |

All failures belong to the new upcoming listing module. One OpenAPI assertion reports `GET /api/events is not implemented`; the other eleven HTTP tests receive 405 Method Not Allowed instead of the prescribed 200 or 401. The existing POST route is present, explaining the 405 response. No collection, fixture or prior-test failures occurred. This confirms genuine RED for the missing feature.

`git diff --exit-code 2e8fd5a -- backend/app backend/tests` returned zero; prior application and test files remain unchanged. `git diff --check` passed. The [complete actual JUnit report](phase-09-red-junit.xml) was copied byte-for-byte from the generated report; matching SHA-256 `A46AA8FC2F73E40FBF8FA9954798C011149E97BF7DDBDCD17334D80101218A5D`.

## Commit boundary and transparency

RED scope is limited to the new test module and two evidence files. Unrelated frontend lockfile and earlier verification report remain excluded. The complete original AI conversation archive remains outstanding; no transcript, result or Git history was fabricated. Mandatory commit trailer: `Co-authored-by: ChatGPT <AI@users.noreply.github.com>`.

Stop after RED. No event listing implementation, search, or Phase 10 work has been introduced.
