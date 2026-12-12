"""Administrator event writes and authenticated upcoming event queries."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, Query, Response, status

from app.database import Database
from app.dependencies import get_current_user, get_database, require_admin
from app.schemas import (
    AddSeatsRequest,
    AuthenticatedUser,
    BookingRequest,
    BookingResponse,
    EventCreateRequest,
    EventResponse,
    EventSearchFilters,
)
from app.services.bookings import EventUnavailableError, book_tickets
from app.services.events import (
    DuplicateEventCodeError,
    EventHasBookingsError,
    EventNotFoundError,
    SeatLimitError,
    add_event_seats,
    create_event,
    delete_event,
    list_upcoming_events,
    search_events,
    update_event,
)


router = APIRouter(prefix="/api/events", tags=["Events"])
EventId = Annotated[int, Path(ge=1, le=2**63 - 1)]


def _event_not_found() -> HTTPException:
    return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")


@router.post("/{event_id}/book", status_code=status.HTTP_201_CREATED, response_model=BookingResponse)
def book(
    event_id: EventId,
    payload: BookingRequest,
    user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    database: Annotated[Database, Depends(get_database)],
) -> BookingResponse:
    try:
        return book_tickets(database, user.id, event_id, payload)
    except EventNotFoundError:
        raise _event_not_found() from None
    except EventUnavailableError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Event started or insufficient seats") from None


@router.post("/{event_id}/add-seats", response_model=EventResponse, dependencies=[Depends(require_admin)])
def add_seats(
    event_id: EventId,
    payload: AddSeatsRequest,
    database: Annotated[Database, Depends(get_database)],
) -> EventResponse:
    try:
        return add_event_seats(database, event_id, payload)
    except SeatLimitError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Seat limit exceeded") from None
    except EventNotFoundError:
        raise _event_not_found() from None


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    response_model=EventResponse,
    dependencies=[Depends(require_admin)],
)
def create(payload: EventCreateRequest, database: Annotated[Database, Depends(get_database)]) -> EventResponse:
    try:
        return create_event(database, payload)
    except DuplicateEventCodeError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Event code is already in use") from None


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(require_admin)])
def remove(
    event_id: EventId,
    database: Annotated[Database, Depends(get_database)],
) -> Response:
    try:
        delete_event(database, event_id)
    except EventNotFoundError:
        raise _event_not_found() from None
    except EventHasBookingsError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot delete event with existing bookings",
        ) from None
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("", response_model=list[EventResponse], dependencies=[Depends(get_current_user)])
def list_upcoming(database: Annotated[Database, Depends(get_database)]) -> list[EventResponse]:
    return list_upcoming_events(database)


@router.get("/search", response_model=list[EventResponse], dependencies=[Depends(get_current_user)])
def search(filters: Annotated[EventSearchFilters, Query()],
           database: Annotated[Database, Depends(get_database)]) -> list[EventResponse]:
    return search_events(database, filters)


@router.put("/{event_id}", response_model=EventResponse, dependencies=[Depends(require_admin)])
def replace(
    event_id: EventId,
    payload: EventCreateRequest,
    database: Annotated[Database, Depends(get_database)],
) -> EventResponse:
    try:
        return update_event(database, event_id, payload)
    except EventNotFoundError:
        raise _event_not_found() from None
    except DuplicateEventCodeError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Event code is already in use") from None
