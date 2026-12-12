import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from '../helpers/renderApp.jsx';

const API_BASE = 'http://127.0.0.1:8000';

const INITIAL_EVENTS = [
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
    name: 'Cloud Summit',
    venue: 'Convention Hall',
    category: 'Technology',
    date_time: '2027-06-20T09:00:00Z',
    ticket_price: '299.00',
    available_seats: 0,
  },
];

function jsonResponse(body, status = 200) {
  if (status === 204) {
    return new Response(null, { status: 204 });
  }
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

function renderAdminPage({
  role = 'admin',
  authenticated = true,
  eventsHandler = () => jsonResponse(INITIAL_EVENTS),
  createHandler = null,
  updateHandler = null,
  deleteHandler = null,
  addSeatsHandler = null,
} = {}) {
  if (authenticated) {
    window.localStorage.setItem('eventhub_access_token', 'valid.jwt.token');
  }
  window.history.replaceState({}, '', '/admin');

  fetch.mockImplementation(async (input, init = {}) => {
    const url = new URL(String(input));
    const method = init.method || 'GET';

    if (url.pathname === '/api/auth/me') {
      const email = role === 'admin' ? 'admin@example.com' : 'user@example.com';
      return jsonResponse({ id: 1, email, role }, 200);
    }
    if (url.pathname === '/api/events' && method === 'GET') {
      return eventsHandler(url, init);
    }
    if (url.pathname === '/api/events' && method === 'POST') {
      return createHandler ? createHandler(url, init) : jsonResponse({ id: 3, ...JSON.parse(init.body) }, 201);
    }
    if (/^\/api\/events\/\d+$/.test(url.pathname) && method === 'PUT') {
      return updateHandler
        ? updateHandler(url, init)
        : jsonResponse({ id: 1, ...JSON.parse(init.body) }, 200);
    }
    if (/^\/api\/events\/\d+$/.test(url.pathname) && method === 'DELETE') {
      return deleteHandler ? deleteHandler(url, init) : jsonResponse(null, 204);
    }
    if (/^\/api\/events\/\d+\/add-seats$/.test(url.pathname) && method === 'POST') {
      return addSeatsHandler
        ? addSeatsHandler(url, init)
        : jsonResponse({ ...INITIAL_EVENTS[0], available_seats: 90 }, 200);
    }
    return jsonResponse({ detail: 'Not Found' }, 404);
  });

  return renderApp();
}

describe('Phase 21 RED: Admin Dashboard event and seat management', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.history.replaceState({}, '', '/');
    vi.stubEnv('VITE_API_BASE_URL', API_BASE);
    vi.stubGlobal('fetch', vi.fn());
  });

  it('renders admin dashboard and existing events for authenticated admins, blocking regular and unauthenticated users', async () => {
    const unauthView = renderAdminPage({ authenticated: false });
    await waitFor(() => {
      expect(window.location.pathname).toBe('/login');
    });
    expect(fetch).not.toHaveBeenCalled();
    unauthView.unmount();

    const regularView = renderAdminPage({ role: 'user' });
    expect(await screen.findByRole('alert')).toHaveTextContent(/insufficient permissions|not authorized/i);
    expect(screen.queryByRole('button', { name: /create event|new event/i })).not.toBeInTheDocument();
    regularView.unmount();

    renderAdminPage({ role: 'admin' });
    expect(await screen.findByRole('heading', { name: /admin console/i })).toBeInTheDocument();
    expect(await screen.findByText(/Midnight Jazz Gala/)).toBeInTheDocument();
    expect(screen.getByText(/Cloud Summit/)).toBeInTheDocument();
    expect(screen.getByText(/JAZZ-2027/)).toBeInTheDocument();
    expect(screen.getByText(/TECH-2027/)).toBeInTheDocument();
  });

  it('validates mandatory fields, ticket price, and seat count before calling POST /api/events', async () => {
    let createCalls = 0;
    renderAdminPage({
      createHandler: () => {
        createCalls += 1;
        return jsonResponse({}, 201);
      },
    });

    await screen.findByText(/Midnight Jazz Gala/);

    fireEvent.click(screen.getByRole('button', { name: /create event|new event/i }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /save event|create event/i }));

    expect(await within(dialog).findByRole('alert')).toBeInTheDocument();
    expect(createCalls).toBe(0);

    fireEvent.change(within(dialog).getByLabelText(/event code/i), { target: { value: 'NEW-2027' } });
    fireEvent.change(within(dialog).getByLabelText(/event name/i), { target: { value: 'Rock Fest' } });
    fireEvent.change(within(dialog).getByLabelText(/venue/i), { target: { value: 'Arena' } });
    fireEvent.change(within(dialog).getByLabelText(/category/i), { target: { value: 'Music' } });
    fireEvent.change(within(dialog).getByLabelText(/date and time/i), { target: { value: '2027-08-15T18:00' } });
    fireEvent.change(within(dialog).getByLabelText(/ticket price/i), { target: { value: '-10' } });
    fireEvent.change(within(dialog).getByLabelText(/available seats/i), { target: { value: '1.5' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /save event|create event/i }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/price|seats/i);
    expect(createCalls).toBe(0);
  });

  it('creates an event via POST /api/events, refreshes data, and handles 409 duplicate event code', async () => {
    let eventsList = [...INITIAL_EVENTS];
    let attempt = 0;

    renderAdminPage({
      eventsHandler: () => jsonResponse(eventsList),
      createHandler: (_url, init) => {
        attempt += 1;
        const payload = JSON.parse(init.body);
        if (attempt === 1) {
          return jsonResponse({ detail: 'Event code is already in use' }, 409);
        }
        const created = { id: 3, ...payload };
        eventsList = [...eventsList, created];
        return jsonResponse(created, 201);
      },
    });

    await screen.findByText(/Midnight Jazz Gala/);
    fireEvent.click(screen.getByRole('button', { name: /create event|new event/i }));

    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/event code/i), { target: { value: 'JAZZ-2027' } });
    fireEvent.change(within(dialog).getByLabelText(/event name/i), { target: { value: 'Jazz Encore' } });
    fireEvent.change(within(dialog).getByLabelText(/venue/i), { target: { value: 'Main Hall' } });
    fireEvent.change(within(dialog).getByLabelText(/category/i), { target: { value: 'Music' } });
    fireEvent.change(within(dialog).getByLabelText(/date and time/i), { target: { value: '2027-09-01T20:00' } });
    fireEvent.change(within(dialog).getByLabelText(/ticket price/i), { target: { value: '75.00' } });
    fireEvent.change(within(dialog).getByLabelText(/available seats/i), { target: { value: '100' } });

    fireEvent.click(within(dialog).getByRole('button', { name: /save event|create event/i }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/already in use/i);

    fireEvent.change(within(dialog).getByLabelText(/event code/i), { target: { value: 'JAZZ-ENCORE' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /save event|create event/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/created|JAZZ-ENCORE/i);
    expect(await screen.findByText(/Jazz Encore/)).toBeInTheDocument();
  });

  it('opens prepopulated edit form, updates via PUT /api/events/:id, and handles 409 duplicate code', async () => {
    let eventsList = [...INITIAL_EVENTS];
    let updateAttempt = 0;

    renderAdminPage({
      eventsHandler: () => jsonResponse(eventsList),
      updateHandler: (_url, init) => {
        updateAttempt += 1;
        const payload = JSON.parse(init.body);
        if (updateAttempt === 1) {
          return jsonResponse({ detail: 'Event code is already in use' }, 409);
        }
        const updated = { id: 1, ...payload };
        eventsList = eventsList.map((e) => (e.id === 1 ? updated : e));
        return jsonResponse(updated, 200);
      },
    });

    const row = (await screen.findByText(/Midnight Jazz Gala/)).closest('tr, article');
    fireEvent.click(within(row).getByRole('button', { name: /edit/i }));

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByLabelText(/event code/i)).toHaveValue('JAZZ-2027');
    expect(within(dialog).getByLabelText(/event name/i)).toHaveValue('Midnight Jazz Gala');
    expect(within(dialog).getByLabelText(/venue/i)).toHaveValue('City Arena');
    expect(within(dialog).getByLabelText(/available seats/i)).toHaveValue(40);

    fireEvent.change(within(dialog).getByLabelText(/event code/i), { target: { value: 'TECH-2027' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /save changes|update event/i }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/already in use/i);

    fireEvent.change(within(dialog).getByLabelText(/event code/i), { target: { value: 'JAZZ-2027' } });
    fireEvent.change(within(dialog).getByLabelText(/event name/i), { target: { value: 'Midnight Jazz Updated' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /save changes|update event/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/updated/i);
    expect(await screen.findByText(/Midnight Jazz Updated/)).toBeInTheDocument();
  });

  it('opens delete confirmation dialog, closes cleanly on cancel/Escape, deletes via DELETE, and handles errors', async () => {
    let eventsList = [...INITIAL_EVENTS];
    let deleteCalls = 0;

    renderAdminPage({
      eventsHandler: () => jsonResponse(eventsList),
      deleteHandler: (url) => {
        deleteCalls += 1;
        if (deleteCalls === 1) {
          return jsonResponse({ detail: 'Cannot delete event with active bookings' }, 409);
        }
        const id = Number(url.pathname.split('/').pop());
        eventsList = eventsList.filter((e) => e.id !== id);
        return jsonResponse(null, 204);
      },
    });

    const row = (await screen.findByText(/Midnight Jazz Gala/)).closest('tr, article');
    fireEvent.click(within(row).getByRole('button', { name: /delete/i }));

    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /cancel|keep/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(deleteCalls).toBe(0);

    fireEvent.click(within(row).getByRole('button', { name: /delete/i }));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(deleteCalls).toBe(0);

    fireEvent.click(within(row).getByRole('button', { name: /delete/i }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /confirm delete|delete event/i }));
    expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent(/active bookings/i);

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /confirm delete|delete event/i }));
    expect(await screen.findByRole('status')).toHaveTextContent(/deleted/i);
    await waitFor(() => {
      expect(screen.queryByText(/Midnight Jazz Gala/)).not.toBeInTheDocument();
    });
  });

  it('adds seats to sold-out and available events via POST /api/events/:id/add-seats and rejects invalid quantities', async () => {
    let eventsList = [...INITIAL_EVENTS];
    let addSeatsCalls = 0;

    renderAdminPage({
      eventsHandler: () => jsonResponse(eventsList),
      addSeatsHandler: (url, init) => {
        addSeatsCalls += 1;
        const { seats } = JSON.parse(init.body);
        const id = Number(url.pathname.split('/')[3]);
        eventsList = eventsList.map((e) => (e.id === id ? { ...e, available_seats: e.available_seats + seats } : e));
        return jsonResponse(eventsList.find((e) => e.id === id), 200);
      },
    });

    const soldOutRow = (await screen.findByText(/Cloud Summit/)).closest('tr, article');
    fireEvent.click(within(soldOutRow).getByRole('button', { name: /add seats/i }));

    const dialog = screen.getByRole('dialog');
    const seatsInput = within(dialog).getByLabelText(/seats to add|additional seats/i);
    const submitBtn = within(dialog).getByRole('button', { name: /confirm add seats|add seats/i });

    for (const invalid of ['0', '-5', '2.5']) {
      fireEvent.change(seatsInput, { target: { value: invalid } });
      fireEvent.click(submitBtn);
      expect(await within(dialog).findByRole('alert')).toBeInTheDocument();
      expect(addSeatsCalls).toBe(0);
    }

    fireEvent.change(seatsInput, { target: { value: '25' } });
    fireEvent.click(submitBtn);

    expect(await screen.findByRole('status')).toHaveTextContent(/added 25 seats|25 seats/i);
    await waitFor(() => {
      const updatedRow = screen.getByText(/Cloud Summit/).closest('tr, article');
      expect(within(updatedRow).getByText(/25/)).toBeInTheDocument();
    });
  });

  it('handles loading, empty state, duplicate submission prevention, network errors, and 401 session expiration', async () => {
    const pendingList = deferred();
    const pendingCreate = deferred();
    let createCalls = 0;

    const firstView = renderAdminPage({
      eventsHandler: () => pendingList.promise,
      createHandler: () => {
        createCalls += 1;
        return pendingCreate.promise;
      },
    });

    expect(await screen.findByText(/loading events/i)).toBeInTheDocument();
    pendingList.resolve(jsonResponse([]));

    expect(await screen.findByText(/no events/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /create event|new event/i }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/event code/i), { target: { value: 'DUP-1' } });
    fireEvent.change(within(dialog).getByLabelText(/event name/i), { target: { value: 'Dup Test' } });
    fireEvent.change(within(dialog).getByLabelText(/venue/i), { target: { value: 'Hall' } });
    fireEvent.change(within(dialog).getByLabelText(/category/i), { target: { value: 'Arts' } });
    fireEvent.change(within(dialog).getByLabelText(/date and time/i), { target: { value: '2027-10-01T12:00' } });
    fireEvent.change(within(dialog).getByLabelText(/ticket price/i), { target: { value: '25' } });
    fireEvent.change(within(dialog).getByLabelText(/available seats/i), { target: { value: '10' } });

    const saveBtn = within(dialog).getByRole('button', { name: /save event|create event/i });
    fireEvent.click(saveBtn);
    fireEvent.click(saveBtn);
    expect(createCalls).toBe(1);

    pendingCreate.reject(new TypeError('Failed to fetch'));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/unable to connect|try again/i);
    firstView.unmount();

    renderAdminPage({
      eventsHandler: () => jsonResponse({ detail: 'Invalid or missing authentication token' }, 401),
    });
    await waitFor(() => {
      expect(window.location.pathname).toBe('/login');
    });
    expect(window.localStorage.getItem('eventhub_access_token')).toBeNull();
  });
});
