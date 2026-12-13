"""SQLAlchemy model definitions."""

from datetime import datetime
from decimal import Decimal

from sqlalchemy import BigInteger, CheckConstraint, DateTime, ForeignKey, Integer, Numeric, String
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

from app.event_constraints import TICKET_PRICE_PRECISION, TICKET_PRICE_SCALE


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"
    # A deleted user's token subject must never be reused for a new account.
    __table_args__ = {"sqlite_autoincrement": True}

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(320), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(16), default="user")


class Event(Base):
    __tablename__ = "events"
    __table_args__ = (
        CheckConstraint("ticket_price >= 0", name="event_nonnegative_price"),
        CheckConstraint("available_seats >= 0", name="event_nonnegative_seats"),
        {"sqlite_autoincrement": True},
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    event_code: Mapped[str] = mapped_column(String, unique=True)
    name: Mapped[str] = mapped_column(String)
    venue: Mapped[str] = mapped_column(String)
    category: Mapped[str] = mapped_column(String)
    # SQLite stores UTC wall-clock values; the API restores the UTC offset.
    date_time: Mapped[datetime] = mapped_column(DateTime)
    ticket_price: Mapped[Decimal] = mapped_column(Numeric(TICKET_PRICE_PRECISION, TICKET_PRICE_SCALE))
    available_seats: Mapped[int] = mapped_column(BigInteger().with_variant(Integer, "sqlite"))


class Booking(Base):
    __tablename__ = "bookings"
    __table_args__ = (
        CheckConstraint("tickets >= 1", name="booking_positive_tickets"),
        CheckConstraint("status IN ('confirmed', 'cancelled')", name="booking_valid_status"),
        {"sqlite_autoincrement": True},
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    event_id: Mapped[int] = mapped_column(ForeignKey("events.id"))
    tickets: Mapped[int] = mapped_column(BigInteger().with_variant(Integer, "sqlite"))
    # SQLite's numeric affinity would round large decimal totals through a float.
    total_price: Mapped[str] = mapped_column(String)
    booked_at: Mapped[datetime] = mapped_column(DateTime)
    status: Mapped[str] = mapped_column(String)
