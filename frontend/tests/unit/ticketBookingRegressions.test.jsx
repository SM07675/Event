import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from '../helpers/renderApp.jsx';

const API_BASE = 'http://127.0.0.1:8000';

const EVENT_ITEM = {
  id: 1,
  event_code: 'GALA-1',
  name: 'Symphony Night',
  venue: 'Royal Hall',
  category: 'Music',
  date_time: '2027-08-10T20:00:00Z',
  ticket_price: '75.00',
  available_seats: 3,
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

function renderBookingApp(eventsHandler, bookHandler) {
  window.localStorage.setItem('eventhub_access_token', 'valid.jwt.token');
  window.history.replaceState({}, '', '/events');

  fetch.mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    if (url.pathname === '/api/auth/me') {
      return jsonResponse({ id: 1, email: 'buyer@example.com', role: 'user' }, 200);
    }
    if (url.pathname === '/api/events') {
      return eventsHandler(url, init);
    }
    if (url.pathname.endsWith('/book') && init?.method === 'POST') {
      return bookHandler(url, init);
    }
    return jsonResponse({ detail: 'Not Found' }, 404);
  });

  return renderApp();
}

describe('Phase 19 REFACTOR: booking focus management, conflict sync, and edge cases', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.history.replaceState({}, '', '/');
    vi.stubEnv('VITE_API_BASE_URL', API_BASE);
    vi.stubGlobal('fetch', vi.fn());
  });

  it('focuses the quantity input on open, restores focus on close, and closes via backdrop click', async () => {
    renderBookingApp(
      () => jsonResponse([EVENT_ITEM]),
      () => jsonResponse({}, 201),
    );

    const card = await screen.findByRole('article');
    const bookButton = within(card).getByRole('button', { name: /book ticket/i });
    bookButton.focus();
    fireEvent.click(bookButton);

    const dialog = screen.getByRole('dialog');
    const quantityInput = within(dialog).getByLabelText(/ticket quantity/i);
    expect(document.activeElement).toBe(quantityInput);

    // Click backdrop (the fixed overlay wrapping the dialog)
    fireEvent.click(dialog.parentElement);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(bookButton);
  });

  it('rejects empty quantity, clears error on stepper adjust, and guards synchronous double-submit', async () => {
    const pendingBook = deferred();
    let bookCalls = 0;

    renderBookingApp(
      () => jsonResponse([{ ...EVENT_ITEM, available_seats: 1 }]),
      () => {
        bookCalls += 1;
        return pendingBook.promise;
      },
    );

    const card = await screen.findByRole('article');
    fireEvent.click(within(card).getByRole('button', { name: /book ticket/i }));

    const dialog = screen.getByRole('dialog');
    const quantityInput = within(dialog).getByLabelText(/ticket quantity/i);
    const form = dialog.querySelector('form');

    fireEvent.change(quantityInput, { target: { value: '' } });
    fireEvent.submit(form);
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/enter a ticket quantity/i);

    fireEvent.click(within(dialog).getByRole('button', { name: /increase/i }));
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
    expect(quantityInput).toHaveValue(1);

    // Synchronous double form submission fires only one POST request.
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(bookCalls).toBe(1);

    pendingBook.resolve(
      jsonResponse(
        {
          id: 55,
          user_id: 1,
          event_id: 1,
          tickets: 1,
          total_price: '75.00',
          booked_at: '2027-05-01T10:00:00Z',
          status: 'confirmed',
        },
        201,
      ),
    );

    expect(await screen.findByRole('status')).toHaveTextContent(/1 ticket, total \$75\.00/i);
    expect(within(card).getByText(/sold out/i)).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: /book ticket/i })).toBeDisabled();
  });

  it('syncs updated seat availability after a 409 conflict and handles 404 errors safely', async () => {
    let eventsFetchCount = 0;
    let bookAttempt = 0;

    renderBookingApp(
      () => {
        eventsFetchCount += 1;
        const seats = eventsFetchCount === 1 ? 5 : 1;
        return jsonResponse([{ ...EVENT_ITEM, available_seats: seats }]);
      },
      () => {
        bookAttempt += 1;
        if (bookAttempt === 1) {
          return jsonResponse({ detail: 'Event started or insufficient seats' }, 409);
        }
        return jsonResponse({ detail: 'Event not found' }, 404);
      },
    );

    const card = await screen.findByRole('article');
    fireEvent.click(within(card).getByRole('button', { name: /book ticket/i }));

    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /confirm booking/i }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/insufficient seats/i);
    await waitFor(() => {
      expect(within(dialog).getByText(/1 seat available/i)).toBeInTheDocument();
    });

    fireEvent.click(within(dialog).getByRole('button', { name: /confirm booking/i }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/event not found/i);
  });
});
