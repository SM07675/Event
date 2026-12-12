"""Atomic seat allocation and owner-scoped booking queries."""

from datetime import datetime, timezone
from decimal import Decimal, localcontext

from sqlalchemy import select, update

from app.database import Database
from app.event_constraints import TICKET_PRICE_PRECISION, TICKET_PRICE_SCALE
from app.models import Booking, Event
from app.schemas import BookingHistoryItem, BookingRequest, BookingResponse
from app.services.events import EventNotFoundError


class EventUnavailableError(Exception):
    """The event has started or has too few seats."""


def _total_price_text(unit_price: Decimal, tickets: int) -> str:
    """Represent the historical total exactly, including the largest seat count."""
    with localcontext() as context:
        # The largest SQLite integer has 19 decimal digits.
        context.prec = TICKET_PRICE_PRECISION + 19
        return format(unit_price * tickets, f".{TICKET_PRICE_SCALE}f")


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
            if session.scalar(select(Event.id).where(Event.id == event_id)) is None:
                raise EventNotFoundError
            raise EventUnavailableError

        booking = Booking(
            user_id=user_id,
            event_id=event_id,
            tickets=tickets,
            total_price=_total_price_text(price, tickets),
            booked_at=booked_at,
            status="confirmed",
        )
        session.add(booking)
        session.flush()
        return BookingResponse.model_validate(booking)


def list_user_bookings(database: Database, user_id: int) -> list[BookingHistoryItem]:
    """Read the owner's saved bookings and their event details in one query."""
    statement = (
        select(Booking, Event)
        .join(Event, Booking.event_id == Event.id)
        .where(Booking.user_id == user_id)
        .order_by(Booking.booked_at.desc(), Booking.id.desc())
    )
    with database.session() as session:
        return [
            BookingHistoryItem.model_validate({
                "id": booking.id,
                "user_id": booking.user_id,
                "event_id": booking.event_id,
                "tickets": booking.tickets,
                "total_price": booking.total_price,
                "booked_at": booking.booked_at,
                "status": booking.status,
                "event": event,
            })
            for booking, event in session.execute(statement)
        ]
