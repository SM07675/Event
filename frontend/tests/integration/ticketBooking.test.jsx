import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from '../helpers/renderApp.jsx';

const API_BASE = 'http://127.0.0.1:8000';

const UPCOMING_EVENT = {
  id: 1,
  event_code: 'JAZZ-2027',
  name: 'Midnight Jazz Gala',
  venue: 'City Arena',
  category: 'Music',
  date_time: '2027-05-15T19:30:00Z',
  ticket_price: '125.50',
  available_seats: 10,
};

const SOLD_OUT_EVENT = {
  id: 2,
  event_code: 'TECH-2027',
  name: 'Cloud Summit',
  venue: 'Convention Hall',
  category: 'Technology',
  date_time: '2027-06-20T09:00:00Z',
  ticket_price: '200.00',
  available_seats: 0,
};

const STARTED_EVENT = {
  id: 3,
  event_code: 'PAST-2025',
  name: 'Yesterday Expo',
  venue: 'Old Hall',
  category: 'Business',
  date_time: '2025-01-10T10:00:00Z',
  ticket_price: '50.00',
  available_seats: 15,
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

function renderBookingDashboard({
  events = [UPCOMING_EVENT, SOLD_OUT_EVENT],
  eventsHandler = null,
  bookHandler = () =>
    jsonResponse(
      {
        id: 99,
        user_id: 1,
        event_id: UPCOMING_EVENT.id,
        tickets: 2,
        total_price: '251.00',
        booked_at: '2027-05-01T10:00:00Z',
        status: 'confirmed',
      },
      201,
    ),
} = {}) {
  window.localStorage.setItem('eventhub_access_token', 'valid.jwt.token');
  window.history.replaceState({}, '', '/events');

  fetch.mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    if (url.pathname === '/api/auth/me') {
      return jsonResponse({ id: 1, email: 'buyer@example.com', role: 'user' }, 200);
    }
    if (url.pathname === '/api/events') {
      return eventsHandler ? eventsHandler(url, init) : jsonResponse(events, 200);
    }
    if (url.pathname.endsWith('/book') && init?.method === 'POST') {
      return bookHandler(url, init);
    }
    return jsonResponse({ detail: 'Not Found' }, 404);
  });

  return renderApp();
}

describe('Phase 19 RED: ticket booking dialog and reservation flows', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.history.replaceState({}, '', '/');
    vi.stubEnv('VITE_API_BASE_URL', API_BASE);
    vi.stubGlobal('fetch', vi.fn());
  });

  it('displays an enabled Book Ticket button on available upcoming events', async () => {
    renderBookingDashboard({ events: [UPCOMING_EVENT] });

    const card = await screen.findByRole('article');
    const bookButton = within(card).getByRole('button', { name: /book/i });
    expect(bookButton).toBeEnabled();
  });

  it('opens an accessible booking dialog defaulting to quantity 1 and showing unit/total price', async () => {
    renderBookingDashboard({ events: [UPCOMING_EVENT] });

    const card = await screen.findByRole('article');
    fireEvent.click(within(card).getByRole('button', { name: /book/i }));

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    const labelledBy = dialog.getAttribute('aria-labelledby');
    expect(labelledBy).toBeTruthy();
    expect(document.getElementById(labelledBy)).toHaveTextContent(/Midnight Jazz Gala/);

    const quantityInput = within(dialog).getByLabelText(/tickets|quantity/i);
    expect(quantityInput).toHaveValue(1);
    expect(within(dialog).getByText(/\$125\.50/)).toBeInTheDocument();
  });

  it('increases and decreases ticket quantity and updates the calculated total price', async () => {
    renderBookingDashboard({ events: [UPCOMING_EVENT] });

    const card = await screen.findByRole('article');
    fireEvent.click(within(card).getByRole('button', { name: /book/i }));

    const dialog = screen.getByRole('dialog');
    const quantityInput = within(dialog).getByLabelText(/tickets|quantity/i);
    const increaseButton = within(dialog).getByRole('button', { name: /increase/i });
    const decreaseButton = within(dialog).getByRole('button', { name: /decrease/i });

    expect(decreaseButton).toBeDisabled();

    fireEvent.click(increaseButton);
    expect(quantityInput).toHaveValue(2);
    expect(within(dialog).getByText(/\$251\.00/)).toBeInTheDocument();
    expect(decreaseButton).toBeEnabled();

    fireEvent.click(increaseButton);
    expect(quantityInput).toHaveValue(3);
    expect(within(dialog).getByText(/\$376\.50/)).toBeInTheDocument();

    fireEvent.click(decreaseButton);
    expect(quantityInput).toHaveValue(2);
    expect(within(dialog).getByText(/\$251\.00/)).toBeInTheDocument();
  });

  it('prevents zero, negative, fractional, and above-available-seat quantities without calling the API', async () => {
    let bookCalls = 0;
    renderBookingDashboard({
      events: [{ ...UPCOMING_EVENT, available_seats: 4 }],
      bookHandler: () => {
        bookCalls += 1;
        return jsonResponse({}, 201);
      },
    });

    const card = await screen.findByRole('article');
    fireEvent.click(within(card).getByRole('button', { name: /book/i }));

    const dialog = screen.getByRole('dialog');
    const quantityInput = within(dialog).getByLabelText(/tickets|quantity/i);
    const confirmButton = within(dialog).getByRole('button', { name: /confirm booking/i });

    for (const invalidQty of ['0', '-2', '1.5', '5']) {
      fireEvent.change(quantityInput, { target: { value: invalidQty } });
      fireEvent.click(confirmButton);
      expect(await within(dialog).findByRole('alert')).toBeInTheDocument();
      expect(bookCalls).toBe(0);
    }
  });

  it('submits POST /api/events/:id/book, displays confirmation, and updates available seats', async () => {
    let capturedRequest = null;
    renderBookingDashboard({
      events: [UPCOMING_EVENT],
      bookHandler: async (url, init) => {
        capturedRequest = {
          url: url.pathname,
          headers: init.headers,
          body: JSON.parse(init.body),
        };
        return jsonResponse(
          {
            id: 99,
            user_id: 1,
            event_id: UPCOMING_EVENT.id,
            tickets: 2,
            total_price: '251.00',
            booked_at: '2027-05-01T10:00:00Z',
            status: 'confirmed',
          },
          201,
        );
      },
    });

    const card = await screen.findByRole('article');
    fireEvent.click(within(card).getByRole('button', { name: /book/i }));

    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/tickets|quantity/i), { target: { value: '2' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(capturedRequest).toEqual({
        url: '/api/events/1/book',
        headers: expect.objectContaining({
          'Content-Type': 'application/json',
          Authorization: 'Bearer valid.jwt.token',
        }),
        body: { tickets: 2 },
      });
    });

    expect(await screen.findByRole('status')).toHaveTextContent(/confirmed|booking.*99|\$251\.00/i);
    expect(within(card).getByText(/8 seats available/i)).toBeInTheDocument();
  });

  it('disables booking for sold-out events and events that have already started', async () => {
    renderBookingDashboard({ events: [SOLD_OUT_EVENT, STARTED_EVENT] });

    const cards = await screen.findAllByRole('article');
    expect(cards).toHaveLength(2);

    const soldOutButton = within(cards[0]).getByRole('button', { name: /book|sold out/i });
    expect(soldOutButton).toBeDisabled();

    const startedButton = within(cards[1]).getByRole('button', { name: /book|started/i });
    expect(startedButton).toBeDisabled();
    expect(within(cards[1]).getByText(/started/i)).toBeInTheDocument();
  });

  it('handles 409 insufficient seats or concurrent booking conflicts without changing seat counts erroneously', async () => {
    renderBookingDashboard({
      events: [UPCOMING_EVENT],
      bookHandler: () => jsonResponse({ detail: 'Event started or insufficient seats' }, 409),
    });

    const card = await screen.findByRole('article');
    fireEvent.click(within(card).getByRole('button', { name: /book/i }));

    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /confirm booking/i }));

    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent(/insufficient seats|event started/i);
  });

  it('clears session and redirects to /login when booking returns 401', async () => {
    renderBookingDashboard({
      events: [UPCOMING_EVENT],
      bookHandler: () => jsonResponse({ detail: 'Invalid or missing authentication token' }, 401),
    });

    const card = await screen.findByRole('article');
    fireEvent.click(within(card).getByRole('button', { name: /book/i }));

    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(window.location.pathname).toBe('/login');
    });
    expect(window.localStorage.getItem('eventhub_access_token')).toBeNull();
  });

  it('shows loading state and prevents duplicate booking submissions while pending', async () => {
    const pendingBooking = deferred();
    let bookCalls = 0;

    renderBookingDashboard({
      events: [UPCOMING_EVENT],
      bookHandler: () => {
        bookCalls += 1;
        return pendingBooking.promise;
      },
    });

    const card = await screen.findByRole('article');
    fireEvent.click(within(card).getByRole('button', { name: /book/i }));

    const dialog = screen.getByRole('dialog');
    const confirmButton = within(dialog).getByRole('button', { name: /confirm booking/i });
    fireEvent.click(confirmButton);
    fireEvent.click(confirmButton);

    expect(bookCalls).toBe(1);
    const loadingButton = within(dialog).getByRole('button', { name: /booking|confirming/i });
    expect(loadingButton).toBeDisabled();

    pendingBooking.resolve(
      jsonResponse(
        {
          id: 101,
          user_id: 1,
          event_id: 1,
          tickets: 1,
          total_price: '125.50',
          booked_at: '2027-05-01T10:00:00Z',
          status: 'confirmed',
        },
        201,
      ),
    );

    expect(await screen.findByRole('status')).toHaveTextContent(/confirmed|101/i);
  });

  it('closes the booking dialog via Cancel or Escape without making a booking', async () => {
    let bookCalls = 0;
    renderBookingDashboard({
      events: [UPCOMING_EVENT],
      bookHandler: () => {
        bookCalls += 1;
        return jsonResponse({}, 201);
      },
    });

    const card = await screen.findByRole('article');
    fireEvent.click(within(card).getByRole('button', { name: /book/i }));

    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /cancel|close/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(bookCalls).toBe(0);

    fireEvent.click(within(card).getByRole('button', { name: /book/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(bookCalls).toBe(0);
    expect(within(card).getByText(/10 seats available/i)).toBeInTheDocument();
  });

  it('handles network failures and 500 backend errors inside the booking dialog', async () => {
    let attempt = 0;
    renderBookingDashboard({
      events: [UPCOMING_EVENT],
      bookHandler: () => {
        attempt += 1;
        if (attempt === 1) {
          return Promise.reject(new TypeError('Failed to fetch'));
        }
        return jsonResponse({ detail: 'Internal Server Error' }, 500);
      },
    });

    const card = await screen.findByRole('article');
    fireEvent.click(within(card).getByRole('button', { name: /book/i }));

    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /confirm booking/i }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/unable to connect|try again/i);

    fireEvent.click(within(dialog).getByRole('button', { name: /confirm booking/i }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/something went wrong|server|try again/i);
    expect(within(card).getByText(/10 seats available/i)).toBeInTheDocument();
  });
});
