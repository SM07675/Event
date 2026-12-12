import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  toDateTimeLocalInput,
  toUtcIsoDateTime,
  validateAddSeatsQuantity,
  validateEventForm,
} from '../../src/utils/adminEventValidation.js';
import { renderApp } from '../helpers/renderApp.jsx';

const API_BASE = 'http://127.0.0.1:8000';

const SAMPLE_EVENT = {
  id: 10,
  event_code: 'GALA-2027',
  name: 'Winter Charity Gala',
  venue: 'Grand Ballroom',
  category: 'Music',
  date_time: '2027-11-10T19:00:00Z',
  ticket_price: '150.00',
  available_seats: 12,
};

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
  const promise = new Promise((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function renderAdminConsole({
  eventsHandler = () => jsonResponse([SAMPLE_EVENT]),
  updateHandler = null,
  deleteHandler = null,
  addSeatsHandler = null,
} = {}) {
  window.localStorage.setItem('eventhub_access_token', 'admin.jwt.token');
  window.history.replaceState({}, '', '/admin');

  fetch.mockImplementation(async (input, init = {}) => {
    const url = new URL(String(input));
    const method = init.method || 'GET';

    if (url.pathname === '/api/auth/me') {
      return jsonResponse({ id: 1, email: 'admin@example.com', role: 'admin' }, 200);
    }
    if (url.pathname === '/api/events' && method === 'GET') {
      return eventsHandler(url, init);
    }
    if (/^\/api\/events\/\d+$/.test(url.pathname) && method === 'PUT') {
      return updateHandler ? updateHandler(url, init) : jsonResponse(SAMPLE_EVENT, 200);
    }
    if (/^\/api\/events\/\d+$/.test(url.pathname) && method === 'DELETE') {
      return deleteHandler ? deleteHandler(url, init) : jsonResponse(null, 204);
    }
    if (/^\/api\/events\/\d+\/add-seats$/.test(url.pathname) && method === 'POST') {
      return addSeatsHandler ? addSeatsHandler(url, init) : jsonResponse(SAMPLE_EVENT, 200);
    }
    return jsonResponse({ detail: 'Not Found' }, 404);
  });

  return renderApp();
}

describe('Phase 21 REFACTOR: Admin Dashboard validation, focus, and edge-case regressions', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.history.replaceState({}, '', '/');
    vi.stubEnv('VITE_API_BASE_URL', API_BASE);
    vi.stubGlobal('fetch', vi.fn());
  });

  it('validates UTC date-time conversions, invalid dates, and seat addition bounds', () => {
    expect(toDateTimeLocalInput('2027-05-15T19:30:00Z')).toBe('2027-05-15T19:30');
    expect(toDateTimeLocalInput('')).toBe('');
    expect(toDateTimeLocalInput('not-a-date')).toBe('');

    expect(toUtcIsoDateTime('2027-08-15T18:00')).toBe('2027-08-15T18:00:00.000Z');
    expect(toUtcIsoDateTime('2027-08-15T18:00:45')).toBe('2027-08-15T18:00:45.000Z');
    expect(toUtcIsoDateTime('')).toBeNull();
    expect(toUtcIsoDateTime('invalid-date')).toBeNull();

    const invalidForm = validateEventForm({
      event_code: 'CODE-1',
      name: 'Valid Name',
      venue: 'Main Stage',
      category: 'Music',
      date_time: 'bad-timestamp',
      ticket_price: '25.00',
      available_seats: '10',
    });
    expect(invalidForm.payload).toBeNull();
    expect(invalidForm.fieldErrors.date_time).toMatch(/valid date and time/i);

    expect(validateAddSeatsQuantity('').seats).toBeNull();
    expect(validateAddSeatsQuantity('0').seats).toBeNull();
    expect(validateAddSeatsQuantity('-3').seats).toBeNull();
    expect(validateAddSeatsQuantity('1.5').seats).toBeNull();
    expect(validateAddSeatsQuantity('999999999999999999').seats).toBeNull();
    expect(validateAddSeatsQuantity('1')).toEqual({ error: '', seats: 1 });
  });

  it('displays retry UI on initial load failure without false empty state and recovers on Retry', async () => {
    let attempts = 0;
    renderAdminConsole({
      eventsHandler: () => {
        attempts += 1;
        if (attempts === 1) {
          return jsonResponse({ detail: 'Database error' }, 500);
        }
        return jsonResponse([SAMPLE_EVENT], 200);
      },
    });

    expect(await screen.findByRole('alert')).toHaveTextContent(/something went wrong|server|try again/i);
    expect(screen.queryByText(/no events scheduled yet/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(await screen.findByText(/Winter Charity Gala/)).toBeInTheDocument();
  });

  it('focuses dialog inputs, clears validation errors on edit, closes cleanly, and adds a single seat', async () => {
    let currentEvent = { ...SAMPLE_EVENT };
    renderAdminConsole({
      eventsHandler: () => jsonResponse([currentEvent]),
      addSeatsHandler: (_url, init) => {
        const { seats } = JSON.parse(init.body);
        currentEvent = { ...currentEvent, available_seats: currentEvent.available_seats + seats };
        return jsonResponse(currentEvent, 200);
      },
    });

    await screen.findByText(/Winter Charity Gala/);

    const createBtn = screen.getByRole('button', { name: /create event/i });
    createBtn.focus();
    fireEvent.click(createBtn);

    const createDialog = screen.getByRole('dialog');
    expect(within(createDialog).getByLabelText(/event code/i)).toHaveFocus();
    fireEvent.click(within(createDialog).getByRole('button', { name: /save event/i }));
    expect(await within(createDialog).findByRole('alert')).toBeInTheDocument();

    fireEvent.change(within(createDialog).getByLabelText(/event code/i), { target: { value: 'CLR-1' } });
    expect(within(createDialog).queryByRole('alert')).not.toBeInTheDocument();

    fireEvent.click(within(createDialog).getByRole('button', { name: /cancel/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(createBtn).toHaveFocus();

    const addSeatsBtn = screen.getByRole('button', { name: /add seats to winter charity gala/i });
    fireEvent.click(addSeatsBtn);

    const seatsDialog = screen.getByRole('dialog');
    const seatsInput = within(seatsDialog).getByLabelText(/additional seats/i);
    expect(seatsInput).toHaveFocus();

    fireEvent.change(seatsInput, { target: { value: '' } });
    fireEvent.click(within(seatsDialog).getByRole('button', { name: /add seats/i }));
    expect(await within(seatsDialog).findByRole('alert')).toHaveTextContent(/enter the number of seats/i);

    fireEvent.change(seatsInput, { target: { value: '1' } });
    expect(within(seatsDialog).queryByRole('alert')).not.toBeInTheDocument();

    fireEvent.click(seatsDialog.parentElement);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(addSeatsBtn);
    fireEvent.change(within(screen.getByRole('dialog')).getByLabelText(/additional seats/i), {
      target: { value: '1' },
    });
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /add seats/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/added 1 seat to GALA-2027 \(13 now available\)/i);
  });

  it('prevents duplicate submissions and redirects on 401 across edit, delete, and add-seats actions', async () => {
    const pendingAddSeats = deferred();
    let addSeatsCalls = 0;

    const firstView = renderAdminConsole({
      addSeatsHandler: () => {
        addSeatsCalls += 1;
        return pendingAddSeats.promise;
      },
      deleteHandler: () => jsonResponse({ detail: 'Invalid or missing authentication token' }, 401),
    });

    await screen.findByText(/Winter Charity Gala/);
    fireEvent.click(screen.getByRole('button', { name: /add seats to winter charity gala/i }));

    const seatsSubmit = within(screen.getByRole('dialog')).getByRole('button', { name: /add seats/i });
    fireEvent.click(seatsSubmit);
    fireEvent.click(seatsSubmit);
    expect(addSeatsCalls).toBe(1);

    pendingAddSeats.resolve(jsonResponse({ detail: 'Invalid or missing authentication token' }, 401));
    await waitFor(() => {
      expect(window.location.pathname).toBe('/login');
    });
    expect(window.localStorage.getItem('eventhub_access_token')).toBeNull();
    firstView.unmount();

    const secondView = renderAdminConsole({
      deleteHandler: () => jsonResponse({ detail: 'Invalid or missing authentication token' }, 401),
    });
    await screen.findByText(/Winter Charity Gala/);
    fireEvent.click(screen.getByRole('button', { name: /delete winter charity gala/i }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /delete event/i }));
    await waitFor(() => {
      expect(window.location.pathname).toBe('/login');
    });
    secondView.unmount();

    renderAdminConsole({
      updateHandler: () => jsonResponse({ detail: 'Invalid or missing authentication token' }, 401),
    });
    await screen.findByText(/Winter Charity Gala/);
    fireEvent.click(screen.getByRole('button', { name: /edit winter charity gala/i }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /save changes/i }));
    await waitFor(() => {
      expect(window.location.pathname).toBe('/login');
    });
  });
});
