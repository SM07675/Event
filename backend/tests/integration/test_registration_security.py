"""Ensure request validation never echoes client-provided passwords."""

import pytest


pytestmark = pytest.mark.integration


@pytest.mark.parametrize(
    "payload",
    [
        {"email": "not-an-email", "password": "PrivateTestSecret!123"},
        {"password": "MissingEmailSecret!123"},
        {"email": "attendee@example.com", "password": "Short!123"},
    ],
    ids=["invalid-email", "missing-email", "invalid-password"],
)
def test_registration_validation_errors_do_not_echo_password(api_client, payload):
    response = api_client.post("/api/auth/register", json=payload)

    assert response.status_code == 422
    assert payload["password"] not in response.text
    details = response.json()["detail"]
    assert details
    for error in details:
        assert "input" not in error
        assert "ctx" not in error
