"""Phase 22 RED: multi-threaded SQLite concurrency, rollback, and atomicity checks."""

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from threading import Barrier

import pytest
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.database import Database
from app.models import Booking, Event
from app.schemas import BookingRequest, EventCreateRequest, RegistrationRequest
from app.services.bookings import book_tickets
from app.services.events import create_event
from app.services.registration import provision_admin, register_user
from app.services.tokens import JWTSettings, create_access_token


pytestmark = pytest.mark.integration

PASS = "ConcurrencyTest!2026"


def test_simultaneous_users_competing_for_last_tickets_never_overbook(api_client):
    database = api_client.app.state.database
    settings = JWTSettings.from_environment()
    provision_admin(database, RegistrationRequest(email="conc-admin@example.com", password=PASS))

    event = create_event(
        database,
        EventCreateRequest(
            event_code="RACE-LAST-3",
            name="Limited Concert",
            venue="Intimate Hall",
            category="Music",
            date_time=datetime.now(timezone.utc) + timedelta(days=5),
            ticket_price="40.00",
            available_seats=3,
        ),
    )

    user_headers = []
    for idx in range(6):
        u = register_user(database, RegistrationRequest(email=f"racer-{idx}@example.com", password=PASS))
        user_headers.append({"Authorization": f"Bearer {create_access_token(u.id, settings)}"})

    start = Barrier(len(user_headers), timeout=10)

    def attempt_book(headers):
        start.wait()
        return api_client.post(f"/api/events/{event.id}/book", headers=headers, json={"tickets": 1})

    with ThreadPoolExecutor(max_workers=len(user_headers)) as pool:
        responses = list(pool.map(attempt_book, user_headers))

    statuses = [r.status_code for r in responses]
    assert statuses.count(201) == 3, statuses
    assert statuses.count(409) == 3, statuses

    with database.session() as session:
        remaining = session.scalar(select(Event.available_seats).where(Event.id == event.id))
        bookings = session.scalars(select(Booking).where(Booking.event_id == event.id)).all()
        assert remaining == 0
        assert len(bookings) == 3
        assert sum(b.tickets for b in bookings) == 3


def test_concurrent_cancellations_restore_seats_once_and_prevent_duplicate_restoration(api_client):
    database = api_client.app.state.database
    settings = JWTSettings.from_environment()
    user = register_user(database, RegistrationRequest(email="conc-cancel@example.com", password=PASS))
    headers = {"Authorization": f"Bearer {create_access_token(user.id, settings)}"}

    event = create_event(
        database,
        EventCreateRequest(
            event_code="RACE-CANCEL",
            name="Cancel Race",
            venue="Stage",
            category="Theatre",
            date_time=datetime.now(timezone.utc) + timedelta(days=6),
            ticket_price="25.00",
            available_seats=10,
        ),
    )
    booking = book_tickets(database, user.id, event.id, BookingRequest(tickets=4))

    workers = 5
    start = Barrier(workers, timeout=10)

    def attempt_cancel(_):
        start.wait()
        return api_client.post(f"/api/bookings/{booking.id}/cancel", headers=headers)

    with ThreadPoolExecutor(max_workers=workers) as pool:
        responses = list(pool.map(attempt_cancel, range(workers)))

    statuses = [r.status_code for r in responses]
    assert statuses.count(200) == 1, statuses
    assert statuses.count(409) == workers - 1, statuses

    with database.session() as session:
        seats = session.scalar(select(Event.available_seats).where(Event.id == event.id))
        status_saved = session.scalar(select(Booking.status).where(Booking.id == booking.id))
        assert seats == 10
        assert status_saved == "cancelled"


def test_concurrent_add_seats_and_bookings_preserve_exact_seat_inventory(api_client):
    database = api_client.app.state.database
    settings = JWTSettings.from_environment()
    admin = provision_admin(database, RegistrationRequest(email="conc-mix-admin@example.com", password=PASS))
    admin_headers = {"Authorization": f"Bearer {create_access_token(admin.id, settings)}"}

    event = create_event(
        database,
        EventCreateRequest(
            event_code="RACE-MIX",
            name="Mix Capacity",
            venue="Dome",
            category="Sports",
            date_time=datetime.now(timezone.utc) + timedelta(days=8),
            ticket_price="50.00",
            available_seats=10,
        ),
    )

    add_amounts = [5, 7, 3]
    book_amounts = [2, 2, 1, 1]
    book_headers = []
    for i in range(len(book_amounts)):
        u = register_user(database, RegistrationRequest(email=f"mix-u-{i}@example.com", password=PASS))
        book_headers.append({"Authorization": f"Bearer {create_access_token(u.id, settings)}"})

    start = Barrier(len(add_amounts) + len(book_amounts), timeout=10)

    def do_add(amount):
        start.wait()
        return api_client.post(f"/api/events/{event.id}/add-seats", headers=admin_headers, json={"seats": amount})

    def do_book(pair):
        headers, count = pair
        start.wait()
        return api_client.post(f"/api/events/{event.id}/book", headers=headers, json={"tickets": count})

    with ThreadPoolExecutor(max_workers=len(add_amounts) + len(book_amounts)) as pool:
        add_futures = [pool.submit(do_add, amt) for amt in add_amounts]
        book_futures = [pool.submit(do_book, item) for item in zip(book_headers, book_amounts, strict=True)]
        add_results = [f.result() for f in add_futures]
        book_results = [f.result() for f in book_futures]

    assert all(r.status_code == 200 for r in add_results)
    booked_total = sum(r.json()["tickets"] for r in book_results if r.status_code == 201)

    with database.session() as session:
        final_seats = session.scalar(select(Event.available_seats).where(Event.id == event.id))
        assert final_seats == 10 + sum(add_amounts) - booked_total


def test_transaction_rollback_preserves_consistency_on_mid_operation_failure(test_database_path):
    database = Database()
    try:
        from app.models import Base

        Base.metadata.create_all(database.engine)
        user = register_user(database, RegistrationRequest(email="rollback-u@example.com", password=PASS))
        event = create_event(
            database,
            EventCreateRequest(
                event_code="ROLLBACK-EV",
                name="Rollback Check",
                venue="Hall",
                category="Music",
                date_time=datetime.now(timezone.utc) + timedelta(days=4),
                ticket_price="20.00",
                available_seats=8,
            ),
        )

        # Force booking insert failure AFTER seat deduction UPDATE executes in the same transaction
        with database.engine.begin() as conn:
            conn.exec_driver_sql("""
                CREATE TRIGGER fail_booking_insert BEFORE INSERT ON bookings
                BEGIN
                    SELECT RAISE(ABORT, 'simulated booking insert failure');
                END
            """)

        with pytest.raises(IntegrityError):
            book_tickets(database, user.id, event.id, BookingRequest(tickets=3))

        # Seat deduction must be rolled back completely
        with database.session() as session:
            assert session.scalar(select(Event.available_seats).where(Event.id == event.id)) == 8
            assert session.scalars(select(Booking)).all() == []
    finally:
        database.dispose()
