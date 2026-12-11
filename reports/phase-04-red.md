# Phase 4 - user registration RED verification

Date: 2026-12-11

Repository: `D:\EventHub-fresh`, branch `main`. Verified Phase 3 RED `ac5a8fe`, GREEN `a1012dd`, and REFACTOR `21bd1db`, all with required AI co-authorship. The last complete Phase 3 JUnit and coverage reports confirm 16 passes, no errors/skips, and 100% statement/branch coverage. No existing application code or tests were changed to create the registration RED cases.

## Registration acceptance contract

The assessment requires public `POST /api/auth/register`, persistent accounts, and secure authentication. These tests define an email/password request with a 201 public response containing id, normalized email and role `user`, without a password or password hash; duplicate normalized email returns 409 with a clear error. Malformed/missing input and client-supplied privileges return 422. The project uses a minimum password length of 12 characters as a chosen registration security policy (the PDF does not prescribe a particular minimum). Passwords must be individually salted Argon2id hashes, verifiable with the existing pwdlib dependency, and stored in SQLite.

New test file: `backend/tests/integration/test_registration.py`.

| Contract | Cases | Actual RED outcome |
| --- | ---: | --- |
| OpenAPI documents POST registration | 1 | Route absent |
| Successful registration and safe public response | 1 | HTTP 404 instead of 201 |
| Duplicate email, exact and different case | 2 | Initial registration HTTP 404 |
| Invalid email shapes | 4 | HTTP 404 instead of 422 |
| Missing required fields | 3 | HTTP 404 instead of 422 |
| Weak/short passwords incl. boundary | 4 | HTTP 404 instead of 422 |
| Twelve-character valid password | 1 | HTTP 404 instead of 201 |
| Invalid input types | 2 | HTTP 404 instead of 422 |
| Argon2id hashing, verification, unique salts | 1 | Initial registration HTTP 404 |
| File-backed persistence across independent connections | 1 | Initial registration HTTP 404 |
| Role and administrator-flag injection | 2 | HTTP 404 instead of 422 |
| **Total** | **22** | **22 expected failures** |

## Actual executions

The agent collected all 22 registration cases (exit 0). The direct OpenAPI test ran without a socket and failed as expected: `AssertionError: assert '/api/auth/register' in {}` (1 failed, 21 deselected). The previous 15 runnable database and fixture tests passed in 0.55s. The agent's environment has a known Windows asyncio socketpair issue with the HTTP TestClient, so the developer ran the actual complete suite in normal local PowerShell:

```powershell
.\.venv\Scripts\python.exe -m pytest -v --tb=short --junitxml=coverage/phase-04-red-full.xml
```

The original JUnit report was inspected at timestamp `2026-12-11T18:23:06.927693+05:30` (recorded duration 1.197s): **38 tests, 16 passed, 22 failed, zero errors and zero skips**. The 22 failures individually belong to the new registration test module: one missing OpenAPI route and 21 expected HTTP 404 responses from the missing endpoint, before any registration implementation. These failures demonstrate the absent feature, not that the eventual validation, hashing or persistence behavior has already been verified.

The report was copied byte-for-byte to [actual JUnit XML](phase-04-red-junit.xml); its SHA-256 matches the generated source. `git diff --exit-code 21bd1db -- backend/app` and the existing test-file diff returned exit 0. Registration code is still absent.

## Intended RED commit

```text
test(auth): specify failing user registration and credential contracts (Red)

Record the actual 22 expected RED failures and 16 passing existing tests.


Co-authored-by: ChatGPT <AI@users.noreply.github.com>
```

Commit scope: registration tests, RED report and original JUnit evidence only. The frontend lockfile and earlier reverification documentation remain separate. The complete AI conversation archive remains pending. Do not implement registration until the genuine RED commit has been recorded and verified.
