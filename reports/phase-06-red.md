# Phase 6 - JWT authentication RED verification

Date: 2026-12-11

Repository: `D:\EventHub-fresh`, branch `main`. Verified Phase 5 RED `0c3c8b1`, GREEN `7eaf0f7`, and REFACTOR `23f5df3`, including the mandatory AI co-authorship trailers. Phase 5's committed actual JUnit and coverage evidence confirms 75 passes and 100% application coverage. No previously tracked application source or tests were changed for this RED stage.

## Acceptance contract

The assessment requires token-based authentication for protected endpoints. Phase 6 extends the existing successful login response with `access_token` and `token_type: bearer`, retaining the public id, email and role. The access token is signed using the environment-supplied `JWT_SECRET_KEY` and configured HS256 algorithm, with `ACCESS_TOKEN_EXPIRE_MINUTES` controlling lifetime. Claims are intentionally limited to `sub` (persistent user id string), `iat` and `exp`; neither email, role, password, password hash nor a signing secret belongs in the token payload.

The protected identity probe `GET /api/auth/me` is an intentional Phase 6 addition to exercise authentication without prematurely implementing event, booking or role-based authorization endpoints. It returns the live public user identity from persistence; a missing, malformed, tampered, expired, incorrectly signed or otherwise invalid token receives HTTP 401, a generic error and `WWW-Authenticate: Bearer`. A deleted/nonexistent user cannot authenticate with a previously issued or otherwise correctly signed token. Startup must refuse a missing, blank or too-short secret, an unsigned algorithm configuration, and nonpositive or nonnumeric expiration settings. These additional settings checks are security contracts; the PDF does not prescribe the exact `/api/auth/me` route or the exact claim set.

New test file: `backend/tests/integration/test_jwt_authentication.py`.

| Test category | Cases |
| --- | ---: |
| Protected OpenAPI route | 1 |
| Signed token issuance with minimal claims and wrong-key signature check | 1 |
| Configured token lifetime | 1 |
| Valid bearer authenticates public identity | 1 |
| Missing token | 1 |
| Malformed authorization headers | 3 |
| Payload/signature tampering | 2 |
| Expired token | 1 |
| Different signing secret | 1 |
| Unsigned/unapproved algorithm | 2 |
| Required claims absent | 3 |
| Invalid/unknown subjects | 4 |
| Future issued-at | 1 |
| Deleted user | 1 |
| Environment signing-key rotation | 1 |
| Missing/blank/weak secret configuration | 3 |
| Unsigned algorithm configuration | 1 |
| Invalid lifetime configuration | 3 |
| **Total** | **31** |

## Actual RED execution

The agent collected 31 JWT cases successfully using installed PyJWT 2.15.1. The direct OpenAPI check ran without network sockets and failed as expected because `/api/auth/me` was absent (`1 failed in 1.25s`, exit 1). All 26 runnable earlier cases passed (`26 passed in 1.59s`, exit 0). As previously established, the restricted Windows agent environment cannot reliably start HTTP TestClient because of its underlying asyncio socketpair; the developer executed the real complete HTTP-enabled suite from normal PowerShell:

```powershell
.\.venv\Scripts\python.exe -m pytest -v --tb=short --junitxml=coverage/phase-06-red-full.xml
```

Actual JUnit XML timestamp: `2026-12-11T19:26:38.233729+05:30`; recorded duration 5.469 seconds. The original artifact was parsed and every new failure was inspected:

| Result | Actual count |
| --- | ---: |
| Collected | 106 |
| Previously existing tests passed | **75** |
| Expected new JWT RED failures | **31** |
| Errors | 0 |
| Skipped | 0 |

| Expected failure reason | Actual cases |
| --- | ---: |
| Successful login lacks `access_token` | 7 |
| Missing protected endpoint returns 404 instead of 401 | 16 |
| `/api/auth/me` absent from OpenAPI | 1 |
| Missing startup configuration validation (`DID NOT RAISE ValueError`) | 7 |
| **Total** | **31** |

All 31 failures belong to the new JWT test module, and all 75 other cases passed. These failures establish the feature is missing; they do not claim that future issuance, verification, or security behavior has passed yet. The tests do not rely on modifying or sabotaging working login or registration functionality.

The [complete original JUnit report](phase-06-red-junit.xml) was copied byte-for-byte from the generated report; SHA-256 equality was verified. `git diff --exit-code 23f5df3 -- backend/app backend/tests` returned exit 0 for all previously tracked code and tests. JWT implementation and Phase 7 remain absent.

## Intended RED commit and assessment transparency

Commit only the new JWT tests, this RED report and its original JUnit XML. Keep `frontend/package-lock.json` and the earlier unrelated reverification report separate. The original AI conversation archive remains outstanding. Required AI co-author trailer:

```text
Co-authored-by: ChatGPT <AI@users.noreply.github.com>
```

Record and verify the actual RED commit before introducing JWT implementation. No GREEN or Phase 7 work has started.
