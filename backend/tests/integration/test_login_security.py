"""HTTP regression coverage for damaged persisted credentials."""

import pytest

from app.database import Database
from app.models import User


pytestmark = pytest.mark.integration


@pytest.mark.parametrize(
    "encoded",
    ["not-a-recognized-password-hash", "$argon2id$v=19$m=65536,t=3,p=4$invalid$invalid"],
    ids=["unrecognized-hash", "malformed-argon2id"],
)
def test_damaged_stored_hash_is_indistinguishable_from_unknown_account(api_client, encoded):
    database = Database()
    try:
        with database.session() as session:
            session.add(User(email="damaged@example.com", password_hash=encoded, role="user"))
    finally:
        database.dispose()

    password = "LoginRegression!2026"
    damaged = api_client.post("/api/auth/login", json={"email": "damaged@example.com", "password": password})
    unknown = api_client.post("/api/auth/login", json={"email": "unknown@example.com", "password": password})

    assert damaged.status_code == unknown.status_code == 401
    assert damaged.json() == unknown.json() == {"detail": "Invalid email or password"}
    assert password not in damaged.text
    assert encoded not in damaged.text
