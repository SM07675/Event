"""Administrator event creation and authenticated upcoming event listing."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.database import Database
from app.dependencies import get_current_user, get_database, require_admin
from app.schemas import EventCreateRequest, EventResponse, EventSearchFilters
from app.services.events import DuplicateEventCodeError, create_event, list_upcoming_events, search_events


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


@router.get("", response_model=list[EventResponse], dependencies=[Depends(get_current_user)])
def list_upcoming(database: Annotated[Database, Depends(get_database)]) -> list[EventResponse]:
    return list_upcoming_events(database)


@router.get("/search", response_model=list[EventResponse], dependencies=[Depends(get_current_user)])
def search(filters: Annotated[EventSearchFilters, Query()],
           database: Annotated[Database, Depends(get_database)]) -> list[EventResponse]:
    return search_events(database, filters)
