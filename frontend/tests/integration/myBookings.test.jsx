import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from '../helpers/renderApp.jsx';

const API_BASE = 'http://127.0.0.1:8000';

const UPCOMING_CONFIRMED_BOOKING = {
  id: 101,
  user_id: 1,
  event_id: 1,
  tickets: 2,
  total_price: '251.00',
  booked_at: '2027-05-01T10:15:00Z',
  status: 'confirmed',
  event: {
    id: 1,
    event_code: 'JAZZ-2027',
    name: 'Midnight Jazz Gala',
    venue: 'City Arena',
    category: 'Music',
    date_time: '2027-05-15T19:30:00Z',
    ticket_price: '125.50',
    available_seats: 8,
  },
};

const CANCELLED_BOOKING = {
  id: 102,
  user_id: 1,
  event_id: 2,
  tickets: 1,
  total_price: '180.00',
  booked_at: '2027-04-20T08:00:00Z',
  status: 'cancelled',
  event: {
    id: 2,
    event_code: 'OPERA-2027',
    name: 'Spring Opera Night',
    venue: 'Grand Theatre',
    category: 'Theatre',
    date_time: '2027-06-10T18:00:00Z',
    ticket_price: '210.00',
    available_seats: 25,
  },
};

const STARTED_BOOKING = {
  id: 103,
  user_id: 1,
  event_id: 3,
  tickets: 3,
  total_price: '150.00',
  booked_at: '2025-01-01T09:00:00Z',
  status: 'confirmed',
  event: {
    id: 3,
    event_code: 'PAST-2025',
    name: 'Winter Tech Forum',
    venue: 'North Hall',
    category: 'Technology',
    date_time: '2025-01-10T10:00:00Z',
    ticket_price: '50.00',
    available_seats: 5,
  },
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

function renderBookingsPage({
  bookings = [UPCOMING_CONFIRMED_BOOKING, CANCELLED_BOOKING],
  bookingsHandler = null,
  cancelHandler = null,
  eventsHandler = () => jsonResponse([UPCOMING_CONFIRMED_BOOKING.event]),
} = {}) {
  window.localStorage.setItem('eventhub_access_token', 'valid.jwt.token');
  window.history.replaceState({}, '', '/bookings');

  fetch.mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    if (url.pathname === '/api/auth/me') {
      return jsonResponse({ id: 1, email: 'attendee@example.com', role: 'user' }, 200);
    }
    if (url.pathname === '/api/bookings/me') {
      return bookingsHandler ? bookingsHandler(url, init) : jsonResponse(bookings, 200);
    }
    if (url.pathname.endsWith('/cancel') && init?.method === 'POST') {
      return cancelHandler
        ? cancelHandler(url, init)
        : jsonResponse(
            {
              id: UPCOMING_CONFIRMED_BOOKING.id,
              user_id: UPCOMING_CONFIRMED_BOOKING.user_id,
              event_id: UPCOMING_CONFIRMED_BOOKING.event_id,
              tickets: UPCOMING_CONFIRMED_BOOKING.tickets,
              total_price: UPCOMING_CONFIRMED_BOOKING.total_price,
              booked_at: UPCOMING_CONFIRMED_BOOKING.booked_at,
              status: 'cancelled',
            },
            200,
          );
    }
    if (url.pathname === '/api/events') {
      return eventsHandler(url, init);
    }
    return jsonResponse({ detail: 'Not Found' }, 404);
  });

  return renderApp();
}

describe('Phase 20 RED: My Bookings history and cancellation interface', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.history.replaceState({}, '', '/');
    vi.stubEnv('VITE_API_BASE_URL', API_BASE);
    vi.stubGlobal('fetch', vi.fn());
  });

  it('renders My Bookings page and fetches GET /api/bookings/me with bearer JWT', async () => {
    renderBookingsPage();

    expect(await screen.findByRole('heading', { name: /my bookings/i })).toBeInTheDocument();
    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        `${API_BASE}/api/bookings/me`,
        expect.objectContaining({
          headers: expect.objectContaining({ Authorization: 'Bearer valid.jwt.token' }),
        }),
      );
    });
  });

  it('displays multiple bookings with event, price, timestamp, booking ID, and statuses', async () => {
    renderBookingsPage();

    const cards = await screen.findAllByRole('article');
    expect(cards).toHaveLength(2);

    const first = within(cards[0]);
    expect(first.getByRole('heading', { name: /Midnight Jazz Gala/i })).toBeInTheDocument();
    expect(first.getByText(/City Arena/)).toBeInTheDocument();
    expect(first.getByText(/May 15, 2027/)).toBeInTheDocument();
    expect(first.getByText(/19:30/)).toBeInTheDocument();
    expect(first.getByText(/#101/)).toBeInTheDocument();
    expect(first.getByText(/2 tickets/i)).toBeInTheDocument();
    expect(first.getByText(/\$251\.00/)).toBeInTheDocument();
    expect(first.getByText(/10:15/)).toBeInTheDocument();
    expect(first.getByText(/Confirmed/i)).toBeInTheDocument();

    const second = within(cards[1]);
    expect(second.getByRole('heading', { name: /Spring Opera Night/i })).toBeInTheDocument();
    expect(second.getByText(/#102/)).toBeInTheDocument();
    expect(second.getByText(/1 ticket/i)).toBeInTheDocument();
    expect(second.getByText(/\$180\.00/)).toBeInTheDocument();
    expect(second.getByText(/Cancelled/i)).toBeInTheDocument();
  });

  it('displays an empty state when the user has no bookings', async () => {
    renderBookingsPage({ bookings: [] });

    expect(await screen.findByText(/no bookings|haven't booked/i)).toBeInTheDocument();
    expect(screen.queryAllByRole('article')).toHaveLength(0);
  });

  it('enables Cancel Booking only for confirmed upcoming bookings, disabling started or cancelled ones', async () => {
    renderBookingsPage({ bookings: [UPCOMING_CONFIRMED_BOOKING, CANCELLED_BOOKING, STARTED_BOOKING] });

    const cards = await screen.findAllByRole('article');
    expect(cards).toHaveLength(3);

    expect(within(cards[0]).getByRole('button', { name: /cancel booking/i })).toBeEnabled();

    const cancelledBtn = within(cards[1]).queryByRole('button', { name: /cancel/i });
    if (cancelledBtn) {
      expect(cancelledBtn).toBeDisabled();
    }

    const startedBtn = within(cards[2]).queryByRole('button', { name: /cancel/i });
    expect(startedBtn).toBeDisabled();
    expect(within(cards[2]).getByText(/started/i)).toBeInTheDocument();
  });

  it('opens an accessible cancellation confirmation dialog and closes cleanly without cancelling', async () => {
    let cancelCalls = 0;
    renderBookingsPage({
      bookings: [UPCOMING_CONFIRMED_BOOKING],
      cancelHandler: () => {
        cancelCalls += 1;
        return jsonResponse({}, 200);
      },
    });

    const card = await screen.findByRole('article');
    fireEvent.click(within(card).getByRole('button', { name: /cancel booking/i }));

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    const labelledBy = dialog.getAttribute('aria-labelledby');
    expect(labelledBy).toBeTruthy();
    expect(document.getElementById(labelledBy)).toHaveTextContent(/cancel/i);
    expect(within(dialog).getByText(/Midnight Jazz Gala/)).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: /keep booking|close/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(cancelCalls).toBe(0);

    fireEvent.click(within(card).getByRole('button', { name: /cancel booking/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(cancelCalls).toBe(0);
    expect(within(card).getByText(/Confirmed/i)).toBeInTheDocument();
  });

  it('cancels a booking via POST /api/bookings/:id/cancel, preserves price/details, and updates status', async () => {
    let capturedCancel = null;
    renderBookingsPage({
      bookings: [UPCOMING_CONFIRMED_BOOKING],
      cancelHandler: (url, init) => {
        capturedCancel = { pathname: url.pathname, headers: init.headers };
        return jsonResponse(
          {
            id: 101,
            user_id: 1,
            event_id: 1,
            tickets: 2,
            total_price: '251.00',
            booked_at: '2027-05-01T10:15:00Z',
            status: 'cancelled',
          },
          200,
        );
      },
    });

    const card = await screen.findByRole('article');
    fireEvent.click(within(card).getByRole('button', { name: /cancel booking/i }));

    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /confirm cancellation/i }));

    await waitFor(() => {
      expect(capturedCancel).toEqual({
        pathname: '/api/bookings/101/cancel',
        headers: expect.objectContaining({ Authorization: 'Bearer valid.jwt.token' }),
      });
    });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await screen.findByRole('status')).toHaveTextContent(/cancelled|restored/i);
    expect(within(card).getByText(/Cancelled/i)).toBeInTheDocument();
    expect(within(card).getByText(/\$251\.00/)).toBeInTheDocument();
    expect(within(card).getByText(/2 tickets/i)).toBeInTheDocument();
  });

  it('refreshes event availability from GET /api/events after cancellation when returning to Events', async () => {
    let eventSeats = 8;
    renderBookingsPage({
      bookings: [UPCOMING_CONFIRMED_BOOKING],
      cancelHandler: () => {
        eventSeats = 10;
        return jsonResponse({ ...UPCOMING_CONFIRMED_BOOKING, status: 'cancelled' }, 200);
      },
      eventsHandler: () => jsonResponse([{ ...UPCOMING_CONFIRMED_BOOKING.event, available_seats: eventSeats }], 200),
    });

    const card = await screen.findByRole('article');
    fireEvent.click(within(card).getByRole('button', { name: /cancel booking/i }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /confirm cancellation/i }));

    await screen.findByRole('status');

    fireEvent.click(screen.getByRole('link', { name: /^events$/i }));
    expect(await screen.findByText(/10 seats available/i)).toBeInTheDocument();
  });

  it('shows loading states and prevents duplicate cancellation submissions while pending', async () => {
    const pendingList = deferred();
    const pendingCancel = deferred();
    let cancelCalls = 0;

    renderBookingsPage({
      bookingsHandler: () => pendingList.promise,
      cancelHandler: () => {
        cancelCalls += 1;
        return pendingCancel.promise;
      },
    });

    expect(await screen.findByText(/loading bookings/i)).toBeInTheDocument();
    pendingList.resolve(jsonResponse([UPCOMING_CONFIRMED_BOOKING], 200));

    const card = await screen.findByRole('article');
    fireEvent.click(within(card).getByRole('button', { name: /cancel booking/i }));

    const dialog = screen.getByRole('dialog');
    const confirmBtn = within(dialog).getByRole('button', { name: /confirm cancellation/i });
    fireEvent.click(confirmBtn);
    fireEvent.click(confirmBtn);

    expect(cancelCalls).toBe(1);
    expect(within(dialog).getByRole('button', { name: /cancelling/i })).toBeDisabled();

    pendingCancel.resolve(jsonResponse({ ...UPCOMING_CONFIRMED_BOOKING, status: 'cancelled' }, 200));
    expect(await screen.findByRole('status')).toHaveTextContent(/cancelled/i);
  });

  it('clears the JWT session and redirects to /login on 401 from bookings endpoints', async () => {
    renderBookingsPage({
      bookingsHandler: () => jsonResponse({ detail: 'Invalid or missing authentication token' }, 401),
    });

    await waitFor(() => {
      expect(window.location.pathname).toBe('/login');
    });
    expect(window.localStorage.getItem('eventhub_access_token')).toBeNull();
  });

  it('handles network failures and 409/404/500 cancellation errors cleanly without corrupting state', async () => {
    let cancelAttempt = 0;
    renderBookingsPage({
      bookings: [UPCOMING_CONFIRMED_BOOKING],
      cancelHandler: () => {
        cancelAttempt += 1;
        if (cancelAttempt === 1) {
          return jsonResponse({ detail: 'Booking is already cancelled' }, 409);
        }
        if (cancelAttempt === 2) {
          return Promise.reject(new TypeError('Failed to fetch'));
        }
        return jsonResponse({ detail: 'Internal Server Error' }, 500);
      },
    });

    const card = await screen.findByRole('article');
    fireEvent.click(within(card).getByRole('button', { name: /cancel booking/i }));

    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /confirm cancellation/i }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/already cancelled/i);

    fireEvent.click(within(dialog).getByRole('button', { name: /confirm cancellation/i }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/unable to connect|try again/i);

    fireEvent.click(within(dialog).getByRole('button', { name: /confirm cancellation/i }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/something went wrong|server|try again/i);
    expect(within(card).getByText(/Confirmed/i)).toBeInTheDocument();
  });
});
