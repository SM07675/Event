import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import BookingCard from '../../src/components/BookingCard.jsx';
import { renderApp } from '../helpers/renderApp.jsx';

const API_BASE = 'http://127.0.0.1:8000';

const SINGLE_TICKET_BOOKING = {
  id: 205,
  user_id: 1,
  event_id: 1,
  tickets: 1,
  total_price: '60.00',
  booked_at: '2027-05-01T12:00:00Z',
  status: 'confirmed',
  event: {
    id: 1,
    event_code: 'SOLO-2027',
    name: 'Indie Showcase',
    venue: 'Studio B',
    category: 'Music',
    date_time: '2027-07-01T20:00:00Z',
    ticket_price: '60.00',
    available_seats: 12,
  },
};

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function renderMyBookings(bookingsHandler, cancelHandler, eventsHandler = () => jsonResponse([])) {
  window.localStorage.setItem('eventhub_access_token', 'valid.jwt.token');
  window.history.replaceState({}, '', '/bookings');

  fetch.mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    if (url.pathname === '/api/auth/me') {
      return jsonResponse({ id: 1, email: 'attendee@example.com', role: 'user' }, 200);
    }
    if (url.pathname === '/api/bookings/me') {
      return bookingsHandler(url, init);
    }
    if (url.pathname.endsWith('/cancel') && init?.method === 'POST') {
      return cancelHandler(url, init);
    }
    if (url.pathname === '/api/events') {
      return eventsHandler(url, init);
    }
    return jsonResponse({ detail: 'Not Found' }, 404);
  });

  return renderApp();
}

describe('Phase 20 REFACTOR: My Bookings focus, error, and edge-case regressions', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.history.replaceState({}, '', '/');
    vi.stubEnv('VITE_API_BASE_URL', API_BASE);
    vi.stubGlobal('fetch', vi.fn());
  });

  it('displays API errors when fetching bookings fails and supports Browse Events on empty state', async () => {
    const failView = renderMyBookings(
      () => jsonResponse({ detail: 'Internal Server Error' }, 500),
      () => jsonResponse({}, 200),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(/something went wrong|server|try again/i);
    failView.unmount();

    renderMyBookings(
      () => jsonResponse([]),
      () => jsonResponse({}, 200),
    );
    const browseLink = await screen.findByRole('link', { name: /browse upcoming events/i });
    fireEvent.click(browseLink);
    expect(window.location.pathname).toBe('/events');
  });

  it('focuses Keep booking on open, closes on backdrop click restoring focus, and redirects on 401 cancel', async () => {
    renderMyBookings(
      () => jsonResponse([SINGLE_TICKET_BOOKING]),
      () => jsonResponse({ detail: 'Invalid or missing authentication token' }, 401),
    );

    const card = await screen.findByRole('article');
    const cancelTrigger = within(card).getByRole('button', { name: /cancel booking/i });
    cancelTrigger.focus();
    fireEvent.click(cancelTrigger);

    const dialog = screen.getByRole('dialog');
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: /keep booking/i }));

    fireEvent.click(dialog.parentElement);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(cancelTrigger);

    fireEvent.click(cancelTrigger);
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /confirm cancellation/i }));

    await waitFor(() => {
      expect(window.location.pathname).toBe('/login');
    });
    expect(window.localStorage.getItem('eventhub_access_token')).toBeNull();
  });

  it('uses singular seat wording on 1-ticket cancellation and handles unusual timestamp strings', async () => {
    renderMyBookings(
      () => jsonResponse([SINGLE_TICKET_BOOKING]),
      () => jsonResponse({ ...SINGLE_TICKET_BOOKING, status: 'cancelled' }, 200),
    );

    const card = await screen.findByRole('article');
    fireEvent.click(within(card).getByRole('button', { name: /cancel booking/i }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /confirm cancellation/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/1 seat restored/i);

    render(
      <BookingCard
        booking={{
          ...SINGLE_TICKET_BOOKING,
          booked_at: 'Pending',
          event: { ...SINGLE_TICKET_BOOKING.event, date_time: 'TBD' },
        }}
      />,
    );
    expect(screen.getByText('TBD')).toBeInTheDocument();
    expect(screen.getByText('Pending')).toBeInTheDocument();
  });
});
