import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchUpcomingEvents, searchEvents } from '../services/eventsApi.js';
import { getStoredToken } from '../services/sessionStorage.js';
import { formatTicketPrice } from '../utils/bookingValidation.js';
import { INITIAL_EVENT_FILTERS, validateEventFilters } from '../utils/eventFilters.js';
import BookingDialog from './BookingDialog.jsx';
import EventCard from './EventCard.jsx';
import EventFilterBar from './EventFilterBar.jsx';
import Alert from './ui/Alert.jsx';
import CardSkeletonGrid from './ui/CardSkeletonGrid.jsx';
import PageHeaderCard from './ui/PageHeaderCard.jsx';

export default function EventsDashboard({ onUnauthorized }) {
  const [filters, setFilters] = useState(INITIAL_EVENT_FILTERS);
  const [events, setEvents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSearching, setIsSearching] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [hasSearched, setHasSearched] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState(null);
  const [bookingConfirmation, setBookingConfirmation] = useState('');
  const [selectionNotice, setSelectionNotice] = useState('');

  const selectedEvent = events.find((item) => item.id === selectedEventId) ?? null;

  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);
  const abortControllerRef = useRef(null);
  const filtersRef = useRef(filters);
  filtersRef.current = filters;

  const executeQuery = useCallback(
    async (runFetch, { searching = false, fallbackError = 'Unable to load upcoming events.', signal = null } = {}) => {
      const requestId = ++requestIdRef.current;
      setErrorMessage('');
      if (searching) {
        setIsSearching(true);
      } else {
        setIsLoading(true);
      }

      try {
        const data = await runFetch(getStoredToken());
        if (mountedRef.current && requestId === requestIdRef.current) {
          setEvents(Array.isArray(data) ? data : []);
        }
      } catch (error) {
        if (!mountedRef.current || error?.name === 'AbortError' || requestId !== requestIdRef.current) {
          return;
        }
        if (error?.status === 401) {
          onUnauthorized?.();
          return;
        }
        setErrorMessage(error?.message || fallbackError);
      } finally {
        if (mountedRef.current && requestId === requestIdRef.current && !signal?.aborted) {
          setIsLoading(false);
          setIsSearching(false);
        }
      }
    },
    [onUnauthorized],
  );

  useEffect(() => {
    mountedRef.current = true;
    executeQuery((token) => fetchUpcomingEvents(token));

    return () => {
      mountedRef.current = false;
      abortControllerRef.current?.abort();
    };
  }, [executeQuery]);

  useEffect(() => {
    if (isLoading || errorMessage) return;
    let selection;
    try {
      selection = JSON.parse(sessionStorage.getItem('eventhub.selection'));
      sessionStorage.removeItem('eventhub.selection');
    } catch {
      return;
    }
    if (!selection?.name || !selection.date) return;
    const matches = events.filter((event) => {
      const parsedTime = Date.parse(event.date_time);
      if (Number.isNaN(parsedTime)) return false;
      return (
        event.name.toLowerCase() === selection.name.toLowerCase() &&
        new Date(parsedTime).toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' }) === selection.date
      );
    });
    if (matches.length === 1 && matches[0].available_seats > 0 && Date.parse(matches[0].date_time) > Date.now()) {
      setSelectedEventId(matches[0].id);
    } else {
      setSelectionNotice(`Please check the listings below. We couldn't confirm availability for ${selection.name} on ${selection.date}.`);
    }
  }, [events, isLoading, errorMessage]);

  const runFilteredSearch = useCallback(
    (activeFilters) => {
      const validationError = validateEventFilters(activeFilters);
      if (validationError) {
        setErrorMessage(validationError);
        return;
      }

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      setHasSearched(true);

      executeQuery(
        (token) => searchEvents(token, activeFilters, { signal: controller.signal }),
        { searching: true, fallbackError: 'Unable to search events.', signal: controller.signal },
      );
    },
    [executeQuery],
  );

  const handleFilterChange = useCallback((field, value) => {
    setErrorMessage('');
    setFilters((prev) => ({ ...prev, [field]: value }));
  }, []);

  const handleQuickCategory = useCallback(
    (categoryValue) => {
      const nextFilters = { ...filtersRef.current, category: categoryValue };
      setErrorMessage('');
      setFilters(nextFilters);
      const hasAnyFilter = Object.values(nextFilters).some((val) => String(val ?? '').trim() !== '');
      if (!hasAnyFilter) {
        abortControllerRef.current?.abort();
        abortControllerRef.current = null;
        setHasSearched(false);
        executeQuery((token) => fetchUpcomingEvents(token));
        return;
      }
      runFilteredSearch(nextFilters);
    },
    [executeQuery, runFilteredSearch],
  );

  const handleSearch = useCallback(
    (event) => {
      event.preventDefault();
      runFilteredSearch(filtersRef.current);
    },
    [runFilteredSearch],
  );

  const handleClearFilters = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setErrorMessage('');
    setFilters(INITIAL_EVENT_FILTERS);
    setHasSearched(false);
    executeQuery((token) => fetchUpcomingEvents(token));
  }, [executeQuery]);

  const handleOpenBooking = useCallback((event) => {
    setBookingConfirmation('');
    setSelectedEventId(event.id);
  }, []);

  const handleCloseBooking = useCallback(() => {
    setSelectedEventId(null);
  }, []);

  const handleBooked = useCallback((booking, bookedEvent) => {
    setEvents((prev) =>
      prev.map((item) =>
        item.id === bookedEvent.id
          ? { ...item, available_seats: Math.max(0, item.available_seats - booking.tickets) }
          : item,
      ),
    );
    const ticketUnit = booking.tickets === 1 ? 'ticket' : 'tickets';
    const totalFormatted = formatTicketPrice(booking.total_price);
    setBookingConfirmation(
      `Booking #${booking.id} confirmed for ${bookedEvent.name} (${booking.tickets} ${ticketUnit}, total ${totalFormatted}).`,
    );
    setSelectedEventId(null);
  }, []);

  const handleBookingConflict = useCallback(() => {
    const token = getStoredToken();
    fetchUpcomingEvents(token)
      .then((data) => {
        if (mountedRef.current && Array.isArray(data)) {
          setEvents(data);
        }
      })
      .catch(() => {
        // Preserve the dialog's conflict error message if background refresh fails.
      });
  }, []);

  const busy = isLoading || isSearching;

  return (
    <div className="space-y-6">
      <PageHeaderCard
        title="Upcoming Events"
        subtitle="Find tickets by date, venue or price. All times are in UTC."
        action={
          <span className="inline-flex items-center gap-2 rounded-full border border-white/85 bg-white/70 px-3.5 py-1.5 text-xs font-bold text-sky-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_12px_rgba(14,116,144,0.1)]">
            <span className="h-2 w-2 rounded-full bg-sky-600" aria-hidden="true" />
            {events.length} {events.length === 1 ? 'event' : 'events'}
          </span>
        }
      >
        <EventFilterBar
          filters={filters}
          isSearching={isSearching}
          onFilterChange={handleFilterChange}
          onQuickCategory={handleQuickCategory}
          onSubmit={handleSearch}
          onClear={handleClearFilters}
        />
      </PageHeaderCard>

      {selectionNotice && (
        <div role="status" className="rounded-2xl border border-sky-300 bg-sky-50/90 px-4 py-3 text-sm font-medium text-sky-900">
          {selectionNotice}
        </div>
      )}
      {bookingConfirmation && <Alert variant="success">{bookingConfirmation}</Alert>}
      {errorMessage && <Alert variant="error">{errorMessage}</Alert>}

      {busy ? (
        <div className="space-y-4">
          <div
            role="status"
            className="liquid-panel rounded-2xl px-4 py-3 text-sm font-semibold text-sky-900"
          >
            Loading events...
          </div>
          <CardSkeletonGrid />
        </div>
      ) : events.length === 0 ? (
        <section className="liquid-panel rounded-3xl p-10 text-center">
          <h3 className="text-lg font-bold text-slate-900">
            {hasSearched ? 'No events match your search filters.' : 'No upcoming events available.'}
          </h3>
          <p className="mt-1.5 text-sm text-slate-700">
            {hasSearched
              ? 'Try adjusting or clearing your search criteria to see all upcoming events.'
              : 'Check back soon for newly scheduled events.'}
          </p>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard key={event.id} event={event} onBook={handleOpenBooking} />
          ))}
        </div>
      )}

      {selectedEvent && (
        <BookingDialog
          event={selectedEvent}
          onClose={handleCloseBooking}
          onBooked={handleBooked}
          onConflict={handleBookingConflict}
          onUnauthorized={onUnauthorized}
        />
      )}
    </div>
  );
}
