# Phase 7 - role-based authorization RED verification

Date: 2026-12-11

Repository: `D:\EventHub-fresh`, branch `main`. Verified Phase 6 RED `ec6ec11`, GREEN `12ec019`, and REFACTOR `da1ad21`, including the mandatory AI co-authorship trailers. The committed Phase 6 JUnit and coverage evidence confirms 122 passes and 100% application line/branch coverage. No other project repository was accessed.

## Acceptance contract

The assessment separates public authentication from protected and admin-only event/seat operations. Phase 7 introduces the test contract for a reusable `app.dependencies.require_admin` dependency: an authenticated administrator may access an admin-only route, an authenticated regular user receives HTTP 403 with a generic permission-denied response, and an unauthenticated request receives the established HTTP 401 Bearer authentication response. Unknown persisted roles must fail closed with 403 rather than permit access or expose internal validation errors. Role authorization must use the current database role, not token claims, headers, query parameters, or client-supplied role fields. An existing token cannot preserve admin permissions after the account is demoted.

`backend/tests/integration/test_role_authorization.py` builds a separate FastAPI test application with the existing lifespan, auth routes and safe validation handler. The administrator probe `/test-only/admin` is mounted only in this test application via the required dependency; it is not a production endpoint. Trusted test setup seeds administrators directly in the isolated database without providing public role assignment or admin provisioning. No event or booking routes are implemented.

| Test category | Cases |
| --- | ---: |
| Direct admin dependency acceptance and regular-user denial | 2 |
| Regular-user identity access versus admin-only denial | 1 |
| Authenticated admin access and safe identity | 1 |
| Missing authentication | 1 |
| Invalid token or authentication scheme | 2 |
| Signed subject for nonexistent account | 1 |
| Unknown, wrong-case or empty persisted role | 3 |
| Forged admin role claim on a signed regular-user token | 1 |
| Client role headers/query parameters | 1 |
| Public registration and login privilege injection | 2 |
| Revocation of admin access after database demotion | 1 |
| **Total** | **16** |

## Actual RED execution

The agent collected all 16 new cases (exit 0) and ran the targeted suite: `16 failed, 1 warning in 1.40s`, exit 1. Each case failed at the explicit missing contract: `AssertionError: The reusable require_admin authorization dependency is not implemented`. The test-only route is not mounted without its actual dependency; no existing behavior is replaced or stubbed to manufacture a failure. These are missing-feature RED assertions, not validation of the eventual HTTP permission outcomes.

The 40 independently runnable existing tests passed (`40 passed, 1 warning in 1.81s`, exit 0). The bounded complete agent run timed out after 13 seconds in Windows asyncio socketpair initialization for HTTP TestClient. The developer executed the actual complete HTTP-enabled suite in normal PowerShell:

```powershell
.\.venv\Scripts\python.exe -m pytest -v --tb=short --junitxml=coverage/phase-07-red-full.xml
```

The actual generated JUnit XML was inspected at timestamp `2026-12-11T21:59:38.111533+05:30`; recorded duration 6.210 seconds.

| Metric | Actual result |
| --- | ---: |
| Total collected | 138 |
| Previously existing tests passed | **122** |
| Expected new role-authorization failures | **16** |
| Errors | 0 |
| Skipped | 0 |

All 16 new failure messages were individually checked and match the missing `require_admin` dependency. All 122 previous tests passed. The [complete actual JUnit report](phase-07-red-junit.xml) was copied byte-for-byte; SHA-256 equality with the generated artifact was verified. `git diff --exit-code da1ad21 -- backend/app backend/tests` returned exit 0 for the previously tracked production source and tests. No actual authorization implementation exists yet.

## RED commit scope and assessment transparency

Only the new role-authorization test module, this RED verification report and the original full JUnit XML belong to the RED commit. Keep the frontend lockfile and earlier unrelated reverification report separate. The complete original AI conversation archive remains outstanding. Required AI co-authorship trailer:

```text
Co-authored-by: ChatGPT <AI@users.noreply.github.com>
```

Record and verify the actual RED commit before writing authorization implementation. No GREEN or Phase 8 work has started.
