from datetime import datetime, timedelta, timezone

import pytest

from app.schemas import EventCreateRequest, EventSearchFilters
from app.services.events import create_event, list_upcoming_events, search_events


@pytest.mark.integration
def test_listing_and_search_show_soonest_events_first_with_stable_ties(api_client):
    database = api_client.app.state.database
    now = datetime.now(timezone.utc)
    for code, days in [('later', 7), ('first', 1), ('second', 1)]:
        create_event(database, EventCreateRequest(
            event_code=code, name='Concert', venue='Hall', category='Music',
            date_time=now + timedelta(days=days), ticket_price='15.00', available_seats=3,
        ))

    expected = ['first', 'second', 'later']
    assert [e.event_code for e in list_upcoming_events(database)] == expected
    matches = search_events(database, EventSearchFilters(category='music'))
    assert [e.event_code for e in matches] == expected
