"""Administrator event writes and authenticated upcoming event queries."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, Query, Response, status

from app.database import Database
from app.dependencies import get_current_user, get_database, require_admin
from app.schemas import EventCreateRequest, EventResponse, EventSearchFilters
from app.services.events import (
    DuplicateEventCodeError,
    EventNotFoundError,
    create_event,
    delete_event,
    list_upcoming_events,
    search_events,
    update_event,
)


router = APIRouter(prefix="/api/events", tags=["Events"])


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
    event_id: Annotated[int, Path(ge=1, le=2**63 - 1)],
    database: Annotated[Database, Depends(get_database)],
) -> Response:
    try:
        delete_event(database, event_id)
    except EventNotFoundError:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found") from None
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
    event_id: Annotated[int, Path(ge=1, le=2**63 - 1)],
    payload: EventCreateRequest,
    database: Annotated[Database, Depends(get_database)],
) -> EventResponse:
    try:
        return update_event(database, event_id, payload)
    except EventNotFoundError:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found") from None
    except DuplicateEventCodeError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Event code is already in use") from None
