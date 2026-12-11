"""Exercise the Phase 1 FastAPI shell without business routes or a live server."""

import pytest


pytestmark = pytest.mark.integration


def test_openapi_schema_is_available(api_client):
    response = api_client.get("/openapi.json")

    assert response.status_code == 200
    schema = response.json()
    assert schema["info"]["title"] == "EventHub API"
    assert "openapi" in schema
    assert isinstance(schema["paths"], dict)
