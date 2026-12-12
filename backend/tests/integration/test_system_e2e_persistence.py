"""Phase 22 RED: full backend workflow integration, restart persistence, and API defect checks."""

from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.schemas import RegistrationRequest
from app.services.registration import provision_admin


pytestmark = pytest.mark.integration

PASSWORD = "E2EPersistence!2026"


def register_and_login(client: TestClient, email: str, password: str = PASSWORD) -> tuple[int, dict[str, str]]:
    reg = client.post("/api/auth/register", json={"email": email, "password": password})
    assert reg.status_code == 201, reg.text
    login = client.post("/api/auth/login", json={"email": email, "password": password})
    assert login.status_code == 200, login.text
    payload = login.json()
    return payload["id"], {"Authorization": f"Bearer {payload['access_token']}"}


def login_headers(client: TestClient, email: str, password: str = PASSWORD) -> dict[str, str]:
    login = client.post("/api/auth/login", json={"email": email, "password": password})
    assert login.status_code == 200, login.text
    return {"Authorization": f"Bearer {login.json()['access_token']}"}


def test_full_backend_lifecycle_and_restart_persistence(test_database_path):
    future_a = (datetime.now(timezone.utc) + timedelta(days=10)).replace(microsecond=0).isoformat()
    future_b = (datetime.now(timezone.utc) + timedelta(days=20)).replace(microsecond=0).isoformat()

    with TestClient(app) as client_one:
        database = client_one.app.state.database
        provision_admin(database, RegistrationRequest(email="admin-e2e@example.com", password=PASSWORD))
        admin_headers = login_headers(client_one, "admin-e2e@example.com")
        _, user_headers = register_and_login(client_one, "buyer-e2e@example.com")

        # Create two upcoming events
        ev1_res = client_one.post(
            "/api/events",
            headers=admin_headers,
            json={
                "event_code": "E2E-JAZZ",
                "name": "Midnight Jazz Gala",
                "venue": "Grand Hall",
                "category": "Concert",
                "date_time": future_a,
                "ticket_price": "50.00",
                "available_seats": 10,
            },
        )
        assert ev1_res.status_code == 201, ev1_res.text
        ev1 = ev1_res.json()

        ev2_res = client_one.post(
            "/api/events",
            headers=admin_headers,
            json={
                "event_code": "E2E-TECH",
                "name": "Tech Summit",
                "venue": "Expo Center",
                "category": "Conference",
                "date_time": future_b,
                "ticket_price": "120.00",
                "available_seats": 5,
            },
        )
        assert ev2_res.status_code == 201, ev2_res.text
        ev2 = ev2_res.json()

        # Combined multi-filter search
        search_res = client_one.get(
            "/api/events/search",
            headers=user_headers,
            params={
                "name": "Jazz",
                "venue": "Grand",
                "category": "Concert",
                "min_price": "40",
                "max_price": "60",
            },
        )
        assert search_res.status_code == 200, search_res.text
        assert [row["id"] for row in search_res.json()] == [ev1["id"]]

        # Book two tickets on ev1 and book two tickets on ev2 (to cancel later)
        b1_res = client_one.post(f"/api/events/{ev1['id']}/book", headers=user_headers, json={"tickets": 3})
        assert b1_res.status_code == 201, b1_res.text
        assert b1_res.json()["total_price"] == "150.00"

        b2_res = client_one.post(f"/api/events/{ev2['id']}/book", headers=user_headers, json={"tickets": 2})
        assert b2_res.status_code == 201, b2_res.text
        assert b2_res.json()["total_price"] == "240.00"

        # Update ev1 price and add seats; existing booking total_price must stay 150.00
        upd_res = client_one.put(
            f"/api/events/{ev1['id']}",
            headers=admin_headers,
            json={
                "event_code": "E2E-JAZZ",
                "name": "Midnight Jazz Gala",
                "venue": "Grand Hall",
                "category": "Concert",
                "date_time": future_a,
                "ticket_price": "80.00",
                "available_seats": 7,
            },
        )
        assert upd_res.status_code == 200, upd_res.text

        add_res = client_one.post(f"/api/events/{ev1['id']}/add-seats", headers=admin_headers, json={"seats": 5})
        assert add_res.status_code == 200, add_res.text
        assert add_res.json()["available_seats"] == 12

        # Cancel b2 and verify exact seat restoration on ev2 (3 -> 5)
        cancel_res = client_one.post(f"/api/bookings/{b2_res.json()['id']}/cancel", headers=user_headers)
        assert cancel_res.status_code == 200, cancel_res.text
        assert cancel_res.json()["status"] == "cancelled"

        # Create and delete an unbooked third event
        ev3_res = client_one.post(
            "/api/events",
            headers=admin_headers,
            json={
                "event_code": "E2E-TEMP",
                "name": "Temp Event",
                "venue": "Room 1",
                "category": "Meetup",
                "date_time": future_b,
                "ticket_price": "10.00",
                "available_seats": 4,
            },
        )
        assert ev3_res.status_code == 201, ev3_res.text
        del_res = client_one.delete(f"/api/events/{ev3_res.json()['id']}", headers=admin_headers)
        assert del_res.status_code == 204, del_res.text

    # Simulate complete backend restart pointing to the same persistent SQLite database file
    assert test_database_path.is_file()
    with TestClient(app) as client_two:
        reopened_user_headers = login_headers(client_two, "buyer-e2e@example.com")
        events_after_restart = client_two.get("/api/events", headers=reopened_user_headers)
        assert events_after_restart.status_code == 200, events_after_restart.text
        by_code = {item["event_code"]: item for item in events_after_restart.json()}
        assert set(by_code) == {"E2E-JAZZ", "E2E-TECH"}
        assert by_code["E2E-JAZZ"]["available_seats"] == 12
        assert by_code["E2E-JAZZ"]["ticket_price"] == "80.00"
        assert by_code["E2E-TECH"]["available_seats"] == 5

        history_res = client_two.get("/api/bookings/me", headers=reopened_user_headers)
        assert history_res.status_code == 200, history_res.text
        history_by_event = {item["event"]["event_code"]: item for item in history_res.json()}
        assert history_by_event["E2E-JAZZ"]["status"] == "confirmed"
        assert history_by_event["E2E-JAZZ"]["total_price"] == "150.00"
        assert history_by_event["E2E-TECH"]["status"] == "cancelled"
        assert history_by_event["E2E-TECH"]["total_price"] == "240.00"


def test_deleting_event_with_existing_bookings_returns_conflict_without_crashing(test_database_path):
    with TestClient(app, raise_server_exceptions=False) as client:
        database = client.app.state.database
        provision_admin(database, RegistrationRequest(email="admin-del@example.com", password=PASSWORD))
        admin_headers = login_headers(client, "admin-del@example.com")
        _, user_headers = register_and_login(client, "buyer-del@example.com")

        event = client.post(
            "/api/events",
            headers=admin_headers,
            json={
                "event_code": "BOOKED-DEL",
                "name": "Booked Concert",
                "venue": "Arena",
                "category": "Concert",
                "date_time": (datetime.now(timezone.utc) + timedelta(days=5)).isoformat(),
                "ticket_price": "30.00",
                "available_seats": 10,
            },
        ).json()

        booking = client.post(f"/api/events/{event['id']}/book", headers=user_headers, json={"tickets": 2})
        assert booking.status_code == 201, booking.text

        response = client.delete(f"/api/events/{event['id']}", headers=admin_headers)
        assert response.status_code == 409, f"Expected 409 Conflict for booked event deletion, got {response.status_code}"
        assert "booking" in response.json()["detail"].lower()

        still_present = client.get("/api/events", headers=user_headers)
        assert [row["id"] for row in still_present.json()] == [event["id"]]


def test_cors_headers_allow_local_frontend_origin_for_preflight_and_api_responses(api_client):
    preflight = api_client.options(
        "/api/auth/login",
        headers={
            "Origin": "http://127.0.0.1:5173",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type,authorization",
        },
    )
    assert preflight.status_code in (200, 204), preflight.text
    assert preflight.headers.get("access-control-allow-origin") == "http://127.0.0.1:5173"

    e2e_preflight = api_client.options(
        "/api/events",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "authorization",
        },
    )
    assert e2e_preflight.status_code in (200, 204), e2e_preflight.text
    assert e2e_preflight.headers.get("access-control-allow-origin") == "http://localhost:5173"

    untrusted = api_client.options(
        "/api/events",
        headers={
            "Origin": "https://untrusted.example",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert untrusted.headers.get("access-control-allow-origin") is None
