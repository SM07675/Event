import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from '../helpers/renderApp.jsx';

const API_BASE = 'http://127.0.0.1:8000';

const SAMPLE_EVENTS = [
  {
    id: 1,
    event_code: 'JAZZ-2027',
    name: 'Midnight Jazz Gala',
    venue: 'City Arena',
    category: 'Music',
    date_time: '2027-05-15T19:30:00Z',
    ticket_price: '125.50',
    available_seats: 40,
  },
  {
    id: 2,
    event_code: 'TECH-2027',
    name: 'Cloud Architecture Summit',
    venue: 'Convention Hall',
    category: 'Technology',
    date_time: '2027-06-20T09:00:00Z',
    ticket_price: '299.00',
    available_seats: 0,
  },
];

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

function navigateTo(path) {
  window.history.replaceState({}, '', path);
}

function mockApiRoutes({
  role = 'user',
  eventsHandler = () => jsonResponse(SAMPLE_EVENTS),
  searchHandler = () => jsonResponse([SAMPLE_EVENTS[0]]),
} = {}) {
  const email = role === 'admin' ? 'admin@example.com' : 'attendee@example.com';
  fetch.mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    if (url.pathname === '/api/auth/me') {
      return jsonResponse({ id: 1, email, role }, 200);
    }
    if (url.pathname === '/api/events') {
      return eventsHandler(url, init);
    }
    if (url.pathname === '/api/events/search') {
      return searchHandler(url, init);
    }
    return jsonResponse({ detail: 'Not Found' }, 404);
  });
}

function renderDashboard(options = {}) {
  window.localStorage.setItem('eventhub_access_token', 'valid.jwt.token');
  mockApiRoutes(options);
  navigateTo('/events');
  return renderApp();
}

describe('Phase 18 RED: upcoming events dashboard, search, and filtering', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    navigateTo('/');
    vi.stubEnv('VITE_API_BASE_URL', API_BASE);
    vi.stubGlobal('fetch', vi.fn());
  });

  it('renders the event dashboard and fetches upcoming events with the bearer JWT', async () => {
    renderDashboard();

    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        `${API_BASE}/api/events`,
        expect.objectContaining({
          headers: expect.objectContaining({ Authorization: 'Bearer valid.jwt.token' }),
        }),
      );
    });
  });

  it('displays event name, code, venue, category, date, time, ticket price, and seats in reusable event cards', async () => {
    renderDashboard();

    const cards = await screen.findAllByRole('article');
    expect(cards).toHaveLength(2);

    const firstCard = within(cards[0]);
    expect(firstCard.getByRole('heading', { name: /midnight jazz gala/i })).toBeInTheDocument();
    expect(firstCard.getByText(/JAZZ-2027/)).toBeInTheDocument();
    expect(firstCard.getByText(/City Arena/)).toBeInTheDocument();
    expect(firstCard.getByText(/Music/)).toBeInTheDocument();
    expect(firstCard.getByText(/May.*2027/)).toBeInTheDocument();
    expect(firstCard.getByText(/\d{1,2}:\d{2}/)).toBeInTheDocument();
    expect(firstCard.getByText(/125\.50/)).toBeInTheDocument();
    expect(firstCard.getByText(/40/)).toBeInTheDocument();

    const secondCard = within(cards[1]);
    expect(secondCard.getByRole('heading', { name: /cloud architecture summit/i })).toBeInTheDocument();
    expect(secondCard.getByText(/TECH-2027/)).toBeInTheDocument();
    expect(secondCard.getByText(/Convention Hall/)).toBeInTheDocument();
    expect(secondCard.getByText(/Technology/)).toBeInTheDocument();
    expect(secondCard.getByText(/299\.00/)).toBeInTheDocument();
  });

  it('searches events by name using GET /api/events/search', async () => {
    const searchCalls = [];
    renderDashboard({
      searchHandler: (url) => {
        searchCalls.push(url.searchParams.get('name'));
        return jsonResponse([SAMPLE_EVENTS[0]]);
      },
    });

    await screen.findAllByRole('article');

    fireEvent.change(screen.getByLabelText(/event name|search by name/i), { target: { value: 'Jazz' } });
    fireEvent.click(screen.getByRole('button', { name: /search|apply filters/i }));

    await waitFor(() => {
      expect(searchCalls).toEqual(['Jazz']);
    });
    const cards = await screen.findAllByRole('article');
    expect(cards).toHaveLength(1);
    expect(within(cards[0]).getByText(/Midnight Jazz Gala/)).toBeInTheDocument();
  });

  it('filters events by venue and category', async () => {
    let capturedParams = null;
    renderDashboard({
      searchHandler: (url) => {
        capturedParams = Object.fromEntries(url.searchParams.entries());
        return jsonResponse([SAMPLE_EVENTS[0]]);
      },
    });

    await screen.findAllByRole('article');

    fireEvent.change(screen.getByLabelText(/venue/i), { target: { value: 'City Arena' } });
    fireEvent.change(screen.getByLabelText(/category/i), { target: { value: 'Music' } });
    fireEvent.click(screen.getByRole('button', { name: /search|apply filters/i }));

    await waitFor(() => {
      expect(capturedParams).toEqual(expect.objectContaining({ venue: 'City Arena', category: 'Music' }));
    });
    expect(await screen.findByText(/Midnight Jazz Gala/)).toBeInTheDocument();
  });

  it('filters events by start and end date range', async () => {
    let capturedParams = null;
    renderDashboard({
      searchHandler: (url) => {
        capturedParams = Object.fromEntries(url.searchParams.entries());
        return jsonResponse([SAMPLE_EVENTS[0]]);
      },
    });

    await screen.findAllByRole('article');

    fireEvent.change(screen.getByLabelText(/start date|from date/i), { target: { value: '2027-05-01' } });
    fireEvent.change(screen.getByLabelText(/end date|to date/i), { target: { value: '2027-05-31' } });
    fireEvent.click(screen.getByRole('button', { name: /search|apply filters/i }));

    await waitFor(() => {
      expect(capturedParams?.start_date).toContain('2027-05-01');
      expect(capturedParams?.end_date).toContain('2027-05-31');
    });
  });

  it('filters events by minimum and maximum ticket prices', async () => {
    let capturedParams = null;
    renderDashboard({
      searchHandler: (url) => {
        capturedParams = Object.fromEntries(url.searchParams.entries());
        return jsonResponse([SAMPLE_EVENTS[0]]);
      },
    });

    await screen.findAllByRole('article');

    fireEvent.change(screen.getByLabelText(/min price|minimum price/i), { target: { value: '50' } });
    fireEvent.change(screen.getByLabelText(/max price|maximum price/i), { target: { value: '150' } });
    fireEvent.click(screen.getByRole('button', { name: /search|apply filters/i }));

    await waitFor(() => {
      expect(capturedParams).toEqual(expect.objectContaining({ min_price: '50', max_price: '150' }));
    });
  });

  it('applies all search and range filters together in a single API query', async () => {
    let capturedParams = null;
    renderDashboard({
      searchHandler: (url) => {
        capturedParams = Object.fromEntries(url.searchParams.entries());
        return jsonResponse([SAMPLE_EVENTS[0]]);
      },
    });

    await screen.findAllByRole('article');

    fireEvent.change(screen.getByLabelText(/event name|search by name/i), { target: { value: 'Jazz' } });
    fireEvent.change(screen.getByLabelText(/venue/i), { target: { value: 'City' } });
    fireEvent.change(screen.getByLabelText(/category/i), { target: { value: 'Music' } });
    fireEvent.change(screen.getByLabelText(/start date|from date/i), { target: { value: '2027-05-01' } });
    fireEvent.change(screen.getByLabelText(/end date|to date/i), { target: { value: '2027-05-31' } });
    fireEvent.change(screen.getByLabelText(/min price|minimum price/i), { target: { value: '100' } });
    fireEvent.change(screen.getByLabelText(/max price|maximum price/i), { target: { value: '200' } });
    fireEvent.click(screen.getByRole('button', { name: /search|apply filters/i }));

    await waitFor(() => {
      expect(capturedParams).toEqual(
        expect.objectContaining({
          name: 'Jazz',
          venue: 'City',
          category: 'Music',
          min_price: '100',
          max_price: '200',
        }),
      );
      expect(capturedParams?.start_date).toContain('2027-05-01');
      expect(capturedParams?.end_date).toContain('2027-05-31');
    });
  });

  it('clears all filters and reloads the full upcoming event list', async () => {
    let eventsFetchCount = 0;
    renderDashboard({
      eventsHandler: () => {
        eventsFetchCount += 1;
        return jsonResponse(SAMPLE_EVENTS);
      },
      searchHandler: () => jsonResponse([SAMPLE_EVENTS[0]]),
    });

    await screen.findAllByRole('article');
    expect(eventsFetchCount).toBe(1);

    const nameInput = screen.getByLabelText(/event name|search by name/i);
    const minPriceInput = screen.getByLabelText(/min price|minimum price/i);
    fireEvent.change(nameInput, { target: { value: 'Jazz' } });
    fireEvent.change(minPriceInput, { target: { value: '100' } });
    fireEvent.click(screen.getByRole('button', { name: /search|apply filters/i }));

    await waitFor(() => {
      expect(screen.getAllByRole('article')).toHaveLength(1);
    });

    fireEvent.click(screen.getByRole('button', { name: /clear filters|reset/i }));

    expect(nameInput).toHaveValue('');
    expect(minPriceInput).toHaveValue(null);
    await waitFor(() => {
      expect(eventsFetchCount).toBe(2);
      expect(screen.getAllByRole('article')).toHaveLength(2);
    });
  });

  it('rejects reversed date ranges, reversed price ranges, and negative prices without calling search', async () => {
    let searchCalls = 0;
    renderDashboard({
      searchHandler: () => {
        searchCalls += 1;
        return jsonResponse([]);
      },
    });

    await screen.findAllByRole('article');

    fireEvent.change(screen.getByLabelText(/start date|from date/i), { target: { value: '2027-06-10' } });
    fireEvent.change(screen.getByLabelText(/end date|to date/i), { target: { value: '2027-05-10' } });
    fireEvent.click(screen.getByRole('button', { name: /search|apply filters/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/start date|date range/i);
    expect(searchCalls).toBe(0);

    fireEvent.change(screen.getByLabelText(/start date|from date/i), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText(/end date|to date/i), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText(/min price|minimum price/i), { target: { value: '200' } });
    fireEvent.change(screen.getByLabelText(/max price|maximum price/i), { target: { value: '100' } });
    fireEvent.click(screen.getByRole('button', { name: /search|apply filters/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/minimum price|price range/i);
    expect(searchCalls).toBe(0);

    fireEvent.change(screen.getByLabelText(/min price|minimum price/i), { target: { value: '-5' } });
    fireEvent.change(screen.getByLabelText(/max price|maximum price/i), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: /search|apply filters/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/non-negative|negative|0 or greater/i);
    expect(searchCalls).toBe(0);
  });

  it('displays sold-out upcoming events distinctly with zero available seats', async () => {
    renderDashboard({
      eventsHandler: () => jsonResponse([SAMPLE_EVENTS[1]]),
    });

    const card = await screen.findByRole('article');
    expect(within(card).getByText(/sold out/i)).toBeInTheDocument();
    expect(within(card).getByText(/0 seats|0 available/i)).toBeInTheDocument();
  });

  it('displays loading indicators while initial events or search results are fetching', async () => {
    const initialLoad = deferred();
    renderDashboard({
      eventsHandler: () => initialLoad.promise,
    });

    expect(await screen.findByText(/loading events/i)).toBeInTheDocument();

    initialLoad.resolve(jsonResponse(SAMPLE_EVENTS));
    expect(await screen.findAllByRole('article')).toHaveLength(2);
  });

  it('displays an informative empty state when no events match search filters', async () => {
    renderDashboard({
      searchHandler: () => jsonResponse([]),
    });

    await screen.findAllByRole('article');

    fireEvent.change(screen.getByLabelText(/event name|search by name/i), { target: { value: 'Nonexistent' } });
    fireEvent.click(screen.getByRole('button', { name: /search|apply filters/i }));

    expect(await screen.findByText(/no upcoming events|no events match/i)).toBeInTheDocument();
    expect(screen.queryAllByRole('article')).toHaveLength(0);
  });

  it('handles backend API errors and network failures safely without crashing', async () => {
    renderDashboard({
      eventsHandler: () => Promise.reject(new TypeError('Failed to fetch')),
      searchHandler: () => jsonResponse({ detail: 'Internal Server Error' }, 500),
    });

    expect(await screen.findByRole('alert')).toHaveTextContent(/unable to connect|try again/i);

    fireEvent.change(screen.getByLabelText(/event name|search by name/i), { target: { value: 'Jazz' } });
    fireEvent.click(screen.getByRole('button', { name: /search|apply filters/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/something went wrong|server|try again/i);
  });

  it('clears the session and redirects to /login when the events API returns 401', async () => {
    renderDashboard({
      eventsHandler: () => jsonResponse({ detail: 'Invalid or missing authentication token' }, 401),
    });

    await waitFor(() => {
      expect(window.location.pathname).toBe('/login');
    });
    expect(window.localStorage.getItem('eventhub_access_token')).toBeNull();
    expect(screen.getByRole('heading', { name: /sign in to eventhub/i })).toBeInTheDocument();
  });

  it('renders accessible labels for all search and filter controls', async () => {
    renderDashboard();
    await screen.findAllByRole('article');

    expect(screen.getByLabelText(/event name|search by name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/venue/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/category/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/start date|from date/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/end date|to date/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/min price|minimum price/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/max price|maximum price/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /search|apply filters/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /clear filters|reset/i })).toBeInTheDocument();
  });

  it('supports navigation between the events dashboard, bookings/admin routes, and logout', async () => {
    renderDashboard({ role: 'admin' });
    await screen.findAllByRole('article');

    fireEvent.click(screen.getByRole('link', { name: /my bookings/i }));
    expect(window.location.pathname).toBe('/bookings');
    expect(screen.getByRole('heading', { name: /my bookings/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: /^admin$/i }));
    expect(window.location.pathname).toBe('/admin');
    expect(screen.getByRole('heading', { name: /admin console/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: /^events$/i }));
    expect(window.location.pathname).toBe('/events');
    expect(await screen.findAllByRole('article')).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: /log out/i }));
    await waitFor(() => {
      expect(window.location.pathname).toBe('/login');
    });
  });
});
