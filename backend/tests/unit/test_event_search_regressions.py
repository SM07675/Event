"""Regression coverage for UTC bounds and literal SQLite search terms."""

from datetime import datetime, timedelta, timezone

import pytest
from pydantic import ValidationError
from sqlalchemy import event

from app.database import Database
from app.models import Base
from app.schemas import EventCreateRequest, EventSearchFilters
from app.services.events import create_event, search_events


@pytest.mark.unit
def test_explicit_null_bounds_remain_unset():
    filters = EventSearchFilters(start_date=None, end_date=None)
    assert filters.start_date is None and filters.end_date is None


@pytest.mark.unit
@pytest.mark.parametrize(("field", "value"), [
    ("start_date", "0001-01-01T00:00:00+01:00"),
    ("end_date", "9999-12-31T23:59:59-01:00"),
])
def test_utc_conversion_overflow_is_a_field_validation_error(field, value):
    with pytest.raises(ValidationError) as failure:
        EventSearchFilters.model_validate({field: value})
    error, = failure.value.errors()
    assert error["loc"] == (field,)
    assert "outside the supported UTC range" in error["msg"]


@pytest.mark.integration
def test_search_combines_literal_text_and_offset_bounds_in_one_select():
    database = Database()
    try:
        Base.metadata.create_all(database.engine)
        instant = datetime.now(timezone.utc).replace(microsecond=0) + timedelta(days=2)
        for code, name in [("MATCH", "Live 100%_Jazz"), ("OTHER", "Live 100XXJazz")]:
            create_event(database, EventCreateRequest(
                event_code=code, name=name, venue="Hall", category="Music",
                date_time=instant, ticket_price="125.75", available_seats=0,
            ))

        statements = []

        def record(_conn, _cursor, statement, _parameters, _context, _executemany):
            statements.append(statement)

        bound = instant.astimezone(timezone(timedelta(hours=5, minutes=30)))
        filters = EventSearchFilters(name="100%_jazz", start_date=bound, end_date=bound,
                                     min_price="125.75", max_price="125.75")
        event.listen(database.engine, "before_cursor_execute", record)
        try:
            results = search_events(database, filters)
        finally:
            event.remove(database.engine, "before_cursor_execute", record)

        result, = results
        assert result.event_code == "MATCH" and result.available_seats == 0
        statement, = statements
        assert statement.lstrip().upper().startswith("SELECT ")
        assert "100%_jazz" not in statement
    finally:
        database.dispose()
