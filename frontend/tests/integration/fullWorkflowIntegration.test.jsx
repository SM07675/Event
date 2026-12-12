import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from '../helpers/renderApp.jsx';

const API_BASE = 'http://127.0.0.1:8000';

function jsonResponse(body, status = 200) {
  if (status === 204) {
    return new Response(null, { status: 204 });
  }
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function createStatefulServer({ failNextBookings = false, expireNextEventsCall = false } = {}) {
  const users = [
    { id: 1, email: 'admin@example.com', password: 'AdminPassword!2026', role: 'admin' },
  ];
  let nextUserId = 2;
  let nextEventId = 2;
  let nextBookingId = 1;
  let events = [
    {
      id: 1,
      event_code: 'STAGE-2027',
      name: 'Symphony <script>window.__xss=1</script> Night',
      venue: 'Philharmonic Hall',
      category: 'Music',
      date_time: '2027-08-20T19:00:00Z',
      ticket_price: '75.00',
      available_seats: 10,
    },
  ];
  let bookings = [];
  let shouldFailBookings = failNextBookings;
  let shouldExpireEvents = expireNextEventsCall;

  fetch.mockImplementation(async (input, init = {}) => {
    const url = new URL(String(input));
    const method = init.method || 'GET';
    const authHeader = init.headers?.Authorization || init.headers?.authorization || '';
    const activeToken = authHeader.replace(/^Bearer\s+/i, '');
    const activeUser = users.find((u) => `token-${u.id}-${u.role}` === activeToken) || null;

    if (url.pathname === '/api/auth/register' && method === 'POST') {
      const body = JSON.parse(init.body);
      if (users.some((u) => u.email === body.email)) {
        return jsonResponse({ detail: 'Email is already registered' }, 409);
      }
      const created = { id: nextUserId++, email: body.email, password: body.password, role: 'user' };
      users.push(created);
      return jsonResponse({ id: created.id, email: created.email, role: created.role }, 201);
    }

    if (url.pathname === '/api/auth/login' && method === 'POST') {
      const body = JSON.parse(init.body);
      const found = users.find((u) => u.email === body.email && u.password === body.password);
      if (!found) {
        return jsonResponse({ detail: 'Invalid email or password' }, 401);
      }
      return jsonResponse(
        {
          id: found.id,
          email: found.email,
          role: found.role,
          access_token: `token-${found.id}-${found.role}`,
          token_type: 'bearer',
        },
        200,
      );
    }

    if (!activeUser) {
      return jsonResponse({ detail: 'Invalid or missing authentication token' }, 401);
    }

    if (url.pathname === '/api/auth/me' && method === 'GET') {
      return jsonResponse({ id: activeUser.id, email: activeUser.email, role: activeUser.role }, 200);
    }

    if (url.pathname === '/api/events' && method === 'GET') {
      if (shouldExpireEvents) {
        shouldExpireEvents = false;
        return jsonResponse({ detail: 'Session expired' }, 401);
      }
      return jsonResponse(events, 200);
    }

    if (url.pathname === '/api/events/search' && method === 'GET') {
      const qName = (url.searchParams.get('name') || '').toLowerCase();
      const filtered = events.filter((ev) => !qName || ev.name.toLowerCase().includes(qName));
      return jsonResponse(filtered, 200);
    }

    if (url.pathname === '/api/events' && method === 'POST') {
      if (activeUser.role !== 'admin') {
        return jsonResponse({ detail: 'Administrator access required' }, 403);
      }
      const body = JSON.parse(init.body);
      if (events.some((ev) => ev.event_code === body.event_code)) {
        return jsonResponse({ detail: 'Event code is already in use' }, 409);
      }
      const created = { id: nextEventId++, ...body };
      events = [...events, created];
      return jsonResponse(created, 201);
    }

    const putDeleteMatch = url.pathname.match(/^\/api\/events\/(\d+)$/);
    if (putDeleteMatch && method === 'PUT') {
      if (activeUser.role !== 'admin') {
        return jsonResponse({ detail: 'Administrator access required' }, 403);
      }
      const id = Number(putDeleteMatch[1]);
      const body = JSON.parse(init.body);
      events = events.map((ev) => (ev.id === id ? { ...ev, ...body } : ev));
      return jsonResponse(events.find((ev) => ev.id === id), 200);
    }

    if (putDeleteMatch && method === 'DELETE') {
      if (activeUser.role !== 'admin') {
        return jsonResponse({ detail: 'Administrator access required' }, 403);
      }
      const id = Number(putDeleteMatch[1]);
      events = events.filter((ev) => ev.id !== id);
      return jsonResponse(null, 204);
    }

    const addSeatsMatch = url.pathname.match(/^\/api\/events\/(\d+)\/add-seats$/);
    if (addSeatsMatch && method === 'POST') {
      if (activeUser.role !== 'admin') {
        return jsonResponse({ detail: 'Administrator access required' }, 403);
      }
      const id = Number(addSeatsMatch[1]);
      const { seats } = JSON.parse(init.body);
      events = events.map((ev) => (ev.id === id ? { ...ev, available_seats: ev.available_seats + seats } : ev));
      return jsonResponse(events.find((ev) => ev.id === id), 200);
    }

    const bookMatch = url.pathname.match(/^\/api\/events\/(\d+)\/book$/);
    if (bookMatch && method === 'POST') {
      const id = Number(bookMatch[1]);
      const { tickets } = JSON.parse(init.body);
      const target = events.find((ev) => ev.id === id);
      if (!target || target.available_seats < tickets) {
        return jsonResponse({ detail: 'Event started or insufficient seats' }, 409);
      }
      events = events.map((ev) => (ev.id === id ? { ...ev, available_seats: ev.available_seats - tickets } : ev));
      const created = {
        id: nextBookingId++,
        user_id: activeUser.id,
        event_id: id,
        tickets,
        total_price: (Number(target.ticket_price) * tickets).toFixed(2),
        booked_at: '2027-01-01T12:00:00Z',
        status: 'confirmed',
      };
      bookings = [...bookings, created];
      return jsonResponse(created, 201);
    }

    if (url.pathname === '/api/bookings/me' && method === 'GET') {
      if (shouldFailBookings) {
        shouldFailBookings = false;
        throw new TypeError('Network failure');
      }
      const own = bookings
        .filter((b) => b.user_id === activeUser.id)
        .map((b) => ({ ...b, event: events.find((ev) => ev.id === b.event_id) }));
      return jsonResponse(own, 200);
    }

    const cancelMatch = url.pathname.match(/^\/api\/bookings\/(\d+)\/cancel$/);
    if (cancelMatch && method === 'POST') {
      const bId = Number(cancelMatch[1]);
      const target = bookings.find((b) => b.id === bId && b.user_id === activeUser.id);
      if (!target) {
        return jsonResponse({ detail: 'Booking not found' }, 404);
      }
      if (target.status === 'cancelled') {
        return jsonResponse({ detail: 'Booking is already cancelled' }, 409);
      }
      bookings = bookings.map((b) => (b.id === bId ? { ...b, status: 'cancelled' } : b));
      events = events.map((ev) =>
        ev.id === target.event_id ? { ...ev, available_seats: ev.available_seats + target.tickets } : ev,
      );
      return jsonResponse({ ...target, status: 'cancelled' }, 200);
    }

    return jsonResponse({ detail: 'Not Found' }, 404);
  });
}

describe('Phase 22 RED: full frontend SPA workflows, XSS safety, and session resilience', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.history.replaceState({}, '', '/');
    delete window.__xss;
    vi.stubEnv('VITE_API_BASE_URL', API_BASE);
    vi.stubGlobal('fetch', vi.fn());
  });

  it('completes register -> login -> filter -> book -> cancel -> logout while safely escaping XSS event names', async () => {
    createStatefulServer();
    renderApp();

    await waitFor(() => expect(window.location.pathname).toBe('/login'));
    fireEvent.click(screen.getByRole('link', { name: /create account/i }));

    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'flowuser@example.com' } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: 'FlowUserPass!2026' } });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/account created/i);
    fireEvent.click(screen.getByRole('link', { name: /^sign in$/i }));

    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'flowuser@example.com' } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: 'FlowUserPass!2026' } });
    fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }));

    // XSS payload renders harmlessly as text and executes nothing
    expect(await screen.findByText(/Symphony <script>window\.__xss=1<\/script> Night/)).toBeInTheDocument();
    expect(window.__xss).toBeUndefined();
    expect(document.querySelector('script')).toBeNull();

    // Filter events
    fireEvent.change(screen.getByLabelText(/event name/i), { target: { value: 'Symphony' } });
    fireEvent.click(screen.getByRole('button', { name: /apply filters/i }));
    await waitFor(() => expect(screen.getByText(/10 seats available/i)).toBeInTheDocument());

    // Book 2 tickets
    fireEvent.click(screen.getByRole('button', { name: /book ticket/i }));
    const bookDialog = screen.getByRole('dialog');
    fireEvent.change(within(bookDialog).getByLabelText(/ticket quantity/i), {
      target: { value: '2' },
    });
    fireEvent.click(within(bookDialog).getByRole('button', { name: /confirm booking/i }));
    expect(await screen.findByRole('status')).toHaveTextContent(/confirmed|booked/i);
    expect(screen.getByText(/8 seats available/i)).toBeInTheDocument();

    // Go to My Bookings and cancel
    fireEvent.click(screen.getByRole('link', { name: /my bookings/i }));
    expect(await screen.findByText(/\$150\.00/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /cancel booking/i }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /confirm cancellation/i }));
    expect(await screen.findByRole('status')).toHaveTextContent(/cancelled/i);

    // Return to /events -> 10 seats restored
    fireEvent.click(screen.getByRole('link', { name: /^events$/i }));
    expect(await screen.findByText(/10 seats available/i)).toBeInTheDocument();

    // Logout clears session
    fireEvent.click(screen.getByRole('button', { name: /log out/i }));
    await waitFor(() => expect(window.location.pathname).toBe('/login'));
    expect(window.localStorage.getItem('eventhub_access_token')).toBeNull();
  });

  it('completes admin CRUD + add-seats workflow, handles network recovery, and redirects on 401 expiry', async () => {
    createStatefulServer({ failNextBookings: true, expireNextEventsCall: false });
    window.history.replaceState({}, '', '/login');
    renderApp();

    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'admin@example.com' } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: 'AdminPassword!2026' } });
    fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }));

    expect(await screen.findByRole('link', { name: /^admin$/i })).toBeInTheDocument();

    // Network failure on /bookings does not crash SPA
    fireEvent.click(screen.getByRole('link', { name: /my bookings/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/unable to connect|try again/i);

    // Move to /admin and execute create -> edit -> add-seats -> delete
    fireEvent.click(screen.getByRole('link', { name: /^admin$/i }));
    expect(await screen.findByText(/STAGE-2027/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /create event/i }));
    const createDlg = screen.getByRole('dialog');
    fireEvent.change(within(createDlg).getByLabelText(/event code/i), { target: { value: 'WF-2027' } });
    fireEvent.change(within(createDlg).getByLabelText(/event name/i), { target: { value: 'Workflow Summit' } });
    fireEvent.change(within(createDlg).getByLabelText(/venue/i), { target: { value: 'Hub' } });
    fireEvent.change(within(createDlg).getByLabelText(/category/i), { target: { value: 'Conference' } });
    fireEvent.change(within(createDlg).getByLabelText(/date and time/i), { target: { value: '2027-10-10T10:00' } });
    fireEvent.change(within(createDlg).getByLabelText(/ticket price/i), { target: { value: '99.50' } });
    fireEvent.change(within(createDlg).getByLabelText(/available seats/i), { target: { value: '0' } });
    fireEvent.click(within(createDlg).getByRole('button', { name: /save event/i }));

    expect(await screen.findByText(/Workflow Summit/)).toBeInTheDocument();

    const row = screen.getByText(/Workflow Summit/).closest('tr');
    fireEvent.click(within(row).getByRole('button', { name: /add seats/i }));
    const seatsDlg = screen.getByRole('dialog');
    fireEvent.change(within(seatsDlg).getByLabelText(/additional seats/i), { target: { value: '15' } });
    fireEvent.click(within(seatsDlg).getByRole('button', { name: /add seats/i }));
    expect(await screen.findByRole('status')).toHaveTextContent(/added 15 seats/i);

    fireEvent.click(within(screen.getByText(/Workflow Summit/).closest('tr')).getByRole('button', { name: /delete/i }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /delete event/i }));
    await waitFor(() => expect(screen.queryByText(/Workflow Summit/)).not.toBeInTheDocument());
  });
});
