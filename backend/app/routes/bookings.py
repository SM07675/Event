"""Authenticated booking history and owner-only cancellation."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, status

from app.database import Database
from app.dependencies import get_current_user, get_database
from app.schemas import AuthenticatedUser, BookingHistoryItem, BookingResponse
from app.services.bookings import BookingCancellationConflict, BookingNotFoundError, cancel_booking, list_user_bookings


router = APIRouter(prefix="/api/bookings", tags=["Bookings"])


@router.get("/me", response_model=list[BookingHistoryItem])
def list_my_bookings(
    user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    database: Annotated[Database, Depends(get_database)],
) -> list[BookingHistoryItem]:
    return list_user_bookings(database, user.id)


@router.post("/{booking_id}/cancel", response_model=BookingResponse)
def cancel_my_booking(
    booking_id: Annotated[int, Path(ge=1, le=2**63 - 1)],
    user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    database: Annotated[Database, Depends(get_database)],
) -> BookingResponse:
    try:
        return cancel_booking(database, user.id, booking_id)
    except BookingNotFoundError:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found") from None
    except BookingCancellationConflict as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from None
