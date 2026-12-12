"""Atomic seat allocation and confirmed booking persistence."""

from datetime import datetime, timezone
from decimal import localcontext

from sqlalchemy import update

from app.database import Database
from app.models import Booking, Event
from app.schemas import BookingRequest, BookingResponse
from app.services.events import EventNotFoundError


class EventUnavailableError(Exception):
    """The event has started or has too few seats."""


def book_tickets(database: Database, user_id: int, event_id: int, request: BookingRequest) -> BookingResponse:
    tickets = request.tickets
    booked_at = datetime.now(timezone.utc).replace(tzinfo=None)
    reserve_seats = (
        update(Event)
        .where(Event.id == event_id, Event.date_time > booked_at, Event.available_seats >= tickets)
        .values(available_seats=Event.available_seats - tickets)
        .returning(Event.ticket_price)
    )

    with database.session() as session:
        price = session.scalars(reserve_seats).one_or_none()
        if price is None:
            if session.get(Event, event_id) is None:
                raise EventNotFoundError
            raise EventUnavailableError

        # A 12-digit unit price times a 19-digit seat count fits in 31 digits.
        with localcontext() as context:
            context.prec = 31
            total_price = format(price * tickets, ".2f")

        booking = Booking(user_id=user_id, event_id=event_id, tickets=tickets,
                          total_price=total_price, booked_at=booked_at, status="confirmed")
        session.add(booking)
        session.flush()
        return BookingResponse.model_validate(booking)
