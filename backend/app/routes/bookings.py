"""Authenticated account booking history."""

from typing import Annotated

from fastapi import APIRouter, Depends

from app.database import Database
from app.dependencies import get_current_user, get_database
from app.schemas import AuthenticatedUser, BookingHistoryItem
from app.services.bookings import list_user_bookings


router = APIRouter(prefix="/api/bookings", tags=["Bookings"])


@router.get("/me", response_model=list[BookingHistoryItem])
def list_my_bookings(
    user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    database: Annotated[Database, Depends(get_database)],
) -> list[BookingHistoryItem]:
    return list_user_bookings(database, user.id)
