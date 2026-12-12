import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchUpcomingEvents, searchEvents } from '../services/eventsApi.js';
import { getStoredToken } from '../services/sessionStorage.js';
import { formatTicketPrice } from '../utils/bookingValidation.js';
import { INITIAL_EVENT_FILTERS, validateEventFilters } from '../utils/eventFilters.js';
import BookingDialog from './BookingDialog.jsx';
import EventCard from './EventCard.jsx';
import EventFilterBar from './EventFilterBar.jsx';
import Alert from './ui/Alert.jsx';

function EventSkeletonGrid() {
  return (
    <div aria-hidden="true" className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
      {[1, 2, 3].map((slot) => (
        <div
          key={slot}
          className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white/80 p-5 shadow-sm"
        >
          <div className="h-5 w-24 rounded-full bg-slate-200" />
          <div className="mt-4 h-6 w-3/4 rounded bg-slate-200" />
          <div className="mt-5 space-y-2.5">
            <div className="h-4 w-full rounded bg-slate-100" />
            <div className="h-4 w-2/3 rounded bg-slate-100" />
            <div className="h-4 w-1/2 rounded bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function EventsDashboard({ onUnauthorized }) {
  const [filters, setFilters] = useState(INITIAL_EVENT_FILTERS);
  const [events, setEvents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSearching, setIsSearching] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [hasSearched, setHasSearched] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState(null);
  const [bookingConfirmation, setBookingConfirmation] = useState('');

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

  const handleFilterChange = useCallback((field, value) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
  }, []);

  const handleSearch = useCallback(
    (event) => {
      event.preventDefault();
      const activeFilters = filtersRef.current;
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

  const handleClearFilters = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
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
      <section className="rounded-2xl border border-slate-200/90 bg-white/95 p-6 shadow-sm backdrop-blur sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">Upcoming Events</h2>
            <p className="mt-1 text-sm text-slate-600">
              Browse upcoming live events, filter by location or price, and check seat availability.
            </p>
          </div>
          <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            {events.length} {events.length === 1 ? 'event' : 'events'}
          </span>
        </div>

        <EventFilterBar
          filters={filters}
          isSearching={isSearching}
          onFilterChange={handleFilterChange}
          onSubmit={handleSearch}
          onClear={handleClearFilters}
        />
      </section>

      {bookingConfirmation && <Alert variant="success">{bookingConfirmation}</Alert>}
      {errorMessage && <Alert variant="error">{errorMessage}</Alert>}

      {busy ? (
        <div className="space-y-4">
          <div
            role="status"
            className="rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-3 text-sm font-medium text-indigo-800"
          >
            Loading events...
          </div>
          <EventSkeletonGrid />
        </div>
      ) : events.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center shadow-sm">
          <h3 className="text-lg font-semibold text-slate-900">
            {hasSearched ? 'No events match your search filters.' : 'No upcoming events available.'}
          </h3>
          <p className="mt-1.5 text-sm text-slate-600">
            {hasSearched
              ? 'Try adjusting or clearing your search criteria to see all upcoming events.'
              : 'Check back soon for newly scheduled events.'}
          </p>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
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
