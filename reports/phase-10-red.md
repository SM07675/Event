# Phase 10 - Event search and filtering RED

Date: 2026-12-11. Repository: `D:\EventHub-fresh`, branch `main`.

## Baseline and acceptance contracts

Verified Phase 9 RED `dbc147c`, GREEN `6cfe837`, and REFACTOR `cd40013`, all with mandatory AI co-authorship. The committed baseline records 224 passes and 100% measured line and branch coverage. The fresh complete RED run confirms all 224 existing tests pass unchanged.

Only `backend/tests/integration/test_event_search.py` was added. It uses actual database accounts, JWTs, the existing event creation service and isolated file-backed SQLite. The GET `/api/events/search` contract uses optional `name`, `venue`, `category`, `start_date`, `end_date`, `min_price`, and `max_price` query parameters; text filters match partial text case-insensitively, ranges include both bounds, and combined filters use AND. Date range fixtures use ISO 8601 datetime values relative to the current UTC time. Searches return upcoming events only, including sold-out events; no match returns HTTP 200 and an empty JSON array. Invalid ranges return 422; missing/invalid JWTs return 401 with Bearer challenge.

| Acceptance case | Count |
| --- | ---: |
| OpenAPI route | 1 |
| Both authenticated roles | 2 |
| Partial and case-insensitive textual filters | 4 |
| Inclusive date range and single date bound | 2 |
| Inclusive price, equal bounds, free event and single price bound | 4 |
| Combined filters, complete sold-out event response | 1 |
| No filters excludes past events | 1 |
| No matches, conflicting filters and empty database | 3 |
| Reversed date range | 1 |
| Malformed dates, reversed/negative/nonfinite/nonnumeric prices | 8 |
| Missing/invalid authentication | 2 |
| **Total** | **29** |

## Actual RED execution

Agent collection: 253 tests in 1.18 seconds. Independently executable subset: 79 passed, 1 failed, 1 existing warning in 3.47 seconds. Its only failure was the missing GET search operation in OpenAPI. The complete HTTP-enabled suite was executed in developer PowerShell due to the established restricted Windows asyncio socketpair/TestClient startup limitation:

```powershell
cd D:\EventHub-fresh\backend
.\.venv\Scripts\python.exe -m pytest -v --tb=short --junitxml=coverage/phase-10-red-full.xml
```

Actual JUnit timestamp: `2026-12-11T22:50:02.010610+05:30`; duration 13.735 seconds.

| Metric | Result |
| --- | ---: |
| Total | 253 |
| Previous passes | **224** |
| Expected new failures | **29** |
| Unexpected errors | 0 |
| Skipped | 0 |

All failures belong to the new search module: one missing OpenAPI route assertion and 28 actual HTTP 404 responses instead of required 200, 422 or 401. No regressions, fixture errors or collection errors occurred. This is genuine RED evidence of the absent search feature.

`git diff --exit-code cd40013 -- backend/app backend/tests` returned zero; all existing application and test files are unchanged. `git diff --check` passed. The [complete actual JUnit report](phase-10-red-junit.xml) was copied byte-for-byte from the generated report, with matching SHA-256 `57D3C27F57A1BA73CC8C2E337C99994CD92F25219C9A579D9FE16275B843BA09`.

## Commit boundary and transparency

Commit only the new test module and two evidence files. Unrelated frontend lockfile and earlier reverification report remain excluded. Original complete AI conversation exports remain outstanding; no transcript, test result or Git history was fabricated. Mandatory trailer: `Co-authored-by: ChatGPT <AI@users.noreply.github.com>`.

Stop after RED; no search implementation or future phase behavior was introduced.
