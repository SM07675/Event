import { useEffect, useId, useRef, useState } from 'react';
import { fetchUpcomingEvents, searchEvents } from '../services/eventsApi.js';
import { getStoredToken } from '../services/sessionStorage.js';
import { INITIAL_EVENT_FILTERS, validateEventFilters } from '../utils/eventFilters.js';
import EventCard from './EventCard.jsx';
import Alert from './ui/Alert.jsx';
import FormField, { inputClassName } from './ui/FormField.jsx';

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
  const baseId = useId();
  const [filters, setFilters] = useState(INITIAL_EVENT_FILTERS);
  const [events, setEvents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSearching, setIsSearching] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [hasSearched, setHasSearched] = useState(false);

  const requestIdRef = useRef(0);
  const abortControllerRef = useRef(null);

  const loadAllEvents = async () => {
    const requestId = ++requestIdRef.current;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;

    setIsLoading(true);
    setErrorMessage('');
    const token = getStoredToken();

    try {
      const data = await fetchUpcomingEvents(token);
      if (requestId === requestIdRef.current) {
        setEvents(Array.isArray(data) ? data : []);
      }
    } catch (error) {
      if (error?.name === 'AbortError' || requestId !== requestIdRef.current) {
        return;
      }
      if (error?.status === 401) {
        onUnauthorized?.();
        return;
      }
      setErrorMessage(error?.message || 'Unable to load upcoming events.');
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
        setIsSearching(false);
      }
    }
  };

  useEffect(() => {
    let active = true;
    const requestId = ++requestIdRef.current;
    const token = getStoredToken();

    setIsLoading(true);
    setErrorMessage('');

    fetchUpcomingEvents(token)
      .then((data) => {
        if (active && requestId === requestIdRef.current) {
          setEvents(Array.isArray(data) ? data : []);
          setIsLoading(false);
        }
      })
      .catch((error) => {
        if (!active || requestId !== requestIdRef.current) {
          return;
        }
        if (error?.status === 401) {
          onUnauthorized?.();
          return;
        }
        setErrorMessage(error?.message || 'Unable to load upcoming events.');
        setIsLoading(false);
      });

    return () => {
      active = false;
      abortControllerRef.current?.abort();
    };
  }, [onUnauthorized]);

  const updateFilter = (field) => (event) => {
    const { value } = event.target;
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const handleSearch = async (event) => {
    event.preventDefault();
    const validationError = validateEventFilters(filters);
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    const requestId = ++requestIdRef.current;
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsSearching(true);
    setErrorMessage('');
    setHasSearched(true);

    try {
      const data = await searchEvents(getStoredToken(), filters, { signal: controller.signal });
      if (requestId === requestIdRef.current) {
        setEvents(Array.isArray(data) ? data : []);
      }
    } catch (error) {
      if (error?.name === 'AbortError' || requestId !== requestIdRef.current) {
        return;
      }
      if (error?.status === 401) {
        onUnauthorized?.();
        return;
      }
      setErrorMessage(error?.message || 'Unable to search events.');
    } finally {
      if (requestId === requestIdRef.current) {
        setIsSearching(false);
      }
    }
  };

  const handleClearFilters = () => {
    setFilters(INITIAL_EVENT_FILTERS);
    setHasSearched(false);
    setErrorMessage('');
    loadAllEvents();
  };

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

        <form onSubmit={handleSearch} noValidate className="mt-6 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <FormField label="Event name" htmlFor={`${baseId}-name`}>
              <input
                id={`${baseId}-name`}
                name="name"
                type="text"
                value={filters.name}
                onChange={updateFilter('name')}
                placeholder="Search by event name"
                className={inputClassName(false)}
              />
            </FormField>

            <FormField label="Venue" htmlFor={`${baseId}-venue`}>
              <input
                id={`${baseId}-venue`}
                name="venue"
                type="text"
                value={filters.venue}
                onChange={updateFilter('venue')}
                placeholder="e.g. City Arena"
                className={inputClassName(false)}
              />
            </FormField>

            <FormField label="Category" htmlFor={`${baseId}-category`}>
              <input
                id={`${baseId}-category`}
                name="category"
                type="text"
                value={filters.category}
                onChange={updateFilter('category')}
                placeholder="e.g. Music, Technology"
                className={inputClassName(false)}
              />
            </FormField>

            <div className="grid grid-cols-2 gap-3">
              <FormField label="Min price" htmlFor={`${baseId}-min-price`}>
                <input
                  id={`${baseId}-min-price`}
                  name="min_price"
                  type="number"
                  min="0"
                  step="0.01"
                  value={filters.minPrice}
                  onChange={updateFilter('minPrice')}
                  placeholder="0.00"
                  className={inputClassName(false)}
                />
              </FormField>

              <FormField label="Max price" htmlFor={`${baseId}-max-price`}>
                <input
                  id={`${baseId}-max-price`}
                  name="max_price"
                  type="number"
                  min="0"
                  step="0.01"
                  value={filters.maxPrice}
                  onChange={updateFilter('maxPrice')}
                  placeholder="500.00"
                  className={inputClassName(false)}
                />
              </FormField>
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="grid w-full grid-cols-1 gap-4 sm:w-auto sm:grid-cols-2">
              <FormField label="Start date" htmlFor={`${baseId}-start-date`}>
                <input
                  id={`${baseId}-start-date`}
                  name="start_date"
                  type="date"
                  value={filters.startDate}
                  onChange={updateFilter('startDate')}
                  className={inputClassName(false)}
                />
              </FormField>

              <FormField label="End date" htmlFor={`${baseId}-end-date`}>
                <input
                  id={`${baseId}-end-date`}
                  name="end_date"
                  type="date"
                  value={filters.endDate}
                  onChange={updateFilter('endDate')}
                  className={inputClassName(false)}
                />
              </FormField>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleClearFilters}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                Clear filters
              </button>
              <button
                type="submit"
                disabled={isSearching}
                aria-busy={isSearching}
                className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSearching ? 'Searching...' : 'Apply filters'}
              </button>
            </div>
          </div>
        </form>
      </section>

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
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      )}
    </div>
  );
}
