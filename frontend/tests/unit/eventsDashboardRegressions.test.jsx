import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import EventCard from '../../src/components/EventCard.jsx';
import { buildSearchQuery, searchEvents } from '../../src/services/eventsApi.js';
import { getTicketDateParts } from '../../src/utils/dateFormatting.js';
import { INITIAL_EVENT_FILTERS } from '../../src/utils/eventFilters.js';
import { renderApp } from '../helpers/renderApp.jsx';

const API_BASE = 'http://127.0.0.1:8000';

const BASE_EVENT = {
  id: 10,
  event_code: 'SOLO-1',
  name: 'Acoustic Evening',
  venue: 'Studio Hall',
  category: 'Music',
  date_time: '2027-07-04T18:00:00Z',
  ticket_price: '45.00',
  available_seats: 1,
};

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function renderEventsPage(eventsHandler, searchHandler) {
  window.localStorage.setItem('eventhub_access_token', 'valid.jwt.token');
  window.history.replaceState({}, '', '/events');
  fetch.mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    if (url.pathname === '/api/auth/me') {
      return jsonResponse({ id: 1, email: 'attendee@example.com', role: 'user' }, 200);
    }
    if (url.pathname === '/api/events') {
      return eventsHandler(url, init);
    }
    if (url.pathname === '/api/events/search') {
      return searchHandler(url, init);
    }
    return jsonResponse({ detail: 'Not Found' }, 404);
  });
  return renderApp();
}

describe('Phase 18 REFACTOR: dashboard edge cases and race-condition regressions', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.history.replaceState({}, '', '/');
    vi.stubEnv('VITE_API_BASE_URL', API_BASE);
    vi.stubGlobal('fetch', vi.fn());
  });

  it('ignores stale overlapping search responses and AbortErrors so latest results win', async () => {
    const firstSearch = deferred();
    const secondSearch = deferred();
    const signals = [];
    let searchCount = 0;

    renderEventsPage(
      () => jsonResponse([BASE_EVENT]),
      (_url, init) => {
        signals.push(init.signal);
        searchCount += 1;
        return searchCount === 1 ? firstSearch.promise : secondSearch.promise;
      },
    );

    await screen.findByText('Acoustic Evening');

    const nameInput = screen.getByLabelText(/event name/i);
    fireEvent.change(nameInput, { target: { value: 'Old' } });
    fireEvent.click(screen.getByRole('button', { name: /apply filters/i }));

    fireEvent.change(nameInput, { target: { value: 'Latest' } });
    fireEvent.click(screen.getByRole('button', { name: /apply filters/i }));

    expect(signals[0].aborted).toBe(true);
    expect(signals[1].aborted).toBe(false);

    secondSearch.resolve(jsonResponse([{ ...BASE_EVENT, id: 11, name: 'Latest Concert' }]));
    expect(await screen.findByText('Latest Concert')).toBeInTheDocument();

    firstSearch.resolve(jsonResponse([{ ...BASE_EVENT, id: 12, name: 'Stale Concert' }]));
    firstSearch.reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }));

    await waitFor(() => {
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Latest Concert')).toBeInTheDocument();
    expect(screen.queryByText('Stale Concert')).not.toBeInTheDocument();
  });

  it('clears the session and redirects to /login when search returns 401', async () => {
    renderEventsPage(
      () => jsonResponse([BASE_EVENT]),
      () => jsonResponse({ detail: 'Invalid or missing authentication token' }, 401),
    );

    await screen.findByText('Acoustic Evening');

    fireEvent.change(screen.getByLabelText(/event name/i), { target: { value: 'Acoustic' } });
    fireEvent.click(screen.getByRole('button', { name: /apply filters/i }));

    await waitFor(() => {
      expect(window.location.pathname).toBe('/login');
    });
    expect(window.localStorage.getItem('eventhub_access_token')).toBeNull();
  });

  it('validates negative max price and shows empty initial state cleanly', async () => {
    renderEventsPage(
      () => jsonResponse([]),
      () => jsonResponse([]),
    );

    expect(await screen.findByText(/no upcoming events available/i)).toBeInTheDocument();
    expect(screen.getByText('0 events')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/max price/i), { target: { value: '-10' } });
    fireEvent.click(screen.getByRole('button', { name: /apply filters/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/maximum price must be a non-negative/i);
  });

  it('formats singular seat counts and falls back safely on unusual date or price strings', () => {
    const { rerender } = render(<EventCard event={BASE_EVENT} />);
    expect(screen.getByText('1 seat available')).toBeInTheDocument();

    rerender(
      <EventCard
        event={{
          ...BASE_EVENT,
          date_time: 'TBD',
          ticket_price: 'N/A',
        }}
      />,
    );
    expect(screen.getByText('TBD')).toBeInTheDocument();
    expect(screen.getByText('₹N/A')).toBeInTheDocument();
  });

  it('builds /api/events/search without a trailing question mark when filters are empty', async () => {
    fetch.mockResolvedValueOnce(jsonResponse([]));
    expect(buildSearchQuery(INITIAL_EVENT_FILTERS)).toBe('');

    await searchEvents('token-123', INITIAL_EVENT_FILTERS);
    expect(fetch).toHaveBeenCalledWith(
      `${API_BASE}/api/events/search`,
      expect.objectContaining({
        method: 'GET',
        headers: { Authorization: 'Bearer token-123' },
      }),
    );
  });

  it('clears validation errors on filter change, supports quick category pills, and extracts UTC ticket date parts safely', async () => {
    expect(getTicketDateParts('2027-07-04T18:00:00Z')).toEqual(
      expect.objectContaining({ isValid: true, month: 'JUL', day: '04', year: '2027' }),
    );
    expect(getTicketDateParts('TBD')).toEqual(
      expect.objectContaining({ isValid: false, month: 'TBD', day: '--', dateLabel: 'TBD' }),
    );

    const searchQueries = [];
    renderEventsPage(
      () => jsonResponse([BASE_EVENT]),
      (url) => {
        searchQueries.push(url.searchParams.get('category'));
        return jsonResponse([BASE_EVENT]);
      },
    );

    await screen.findByText('Acoustic Evening');

    fireEvent.change(screen.getByLabelText(/start date/i), { target: { value: '2027-08-10' } });
    fireEvent.change(screen.getByLabelText(/end date/i), { target: { value: '2027-08-01' } });
    fireEvent.click(screen.getByRole('button', { name: /apply filters/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/start date/i);

    fireEvent.change(screen.getByLabelText(/end date/i), { target: { value: '2027-08-20' } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Music' }));
    await waitFor(() => {
      expect(searchQueries).toEqual(['Music']);
    });
  });
});
