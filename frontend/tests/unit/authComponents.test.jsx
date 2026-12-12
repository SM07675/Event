import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from '../helpers/renderApp.jsx';

const API_BASE = 'http://127.0.0.1:8000';
const VALID_PASSWORD = 'EventHubAuth!2026';

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function navigateTo(path) {
  window.history.replaceState({}, '', path);
}

describe('Phase 17 REFACTOR: navigation, accessibility, and session regressions', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    navigateTo('/');
    vi.stubEnv('VITE_API_BASE_URL', API_BASE);
    vi.stubGlobal('fetch', vi.fn());
  });

  it('switches between /login and /register via form links and clears field errors on input', () => {
    navigateTo('/login');
    renderApp();

    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
    const emailInput = screen.getByLabelText(/email/i);
    expect(emailInput).toHaveAttribute('aria-invalid', 'true');

    fireEvent.change(emailInput, { target: { value: 'user@example.com' } });
    expect(emailInput).not.toHaveAttribute('aria-invalid', 'true');

    const passwordInput = screen.getByLabelText(/^password$/i);
    fireEvent.change(passwordInput, { target: { value: VALID_PASSWORD } });
    expect(passwordInput).not.toHaveAttribute('aria-invalid', 'true');

    fireEvent.click(screen.getByRole('link', { name: /create account/i }));
    expect(window.location.pathname).toBe('/register');
    expect(screen.getByRole('heading', { name: /create account/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: /sign in/i }));
    expect(window.location.pathname).toBe('/login');
    expect(screen.getByRole('heading', { name: /sign in to eventhub/i })).toBeInTheDocument();
  });

  it('navigates between authenticated routes via Navbar links, aria-current, and browser popstate', async () => {
    window.localStorage.setItem('eventhub_access_token', 'admin.jwt.token');
    fetch.mockResolvedValueOnce(jsonResponse({ id: 1, email: 'admin@example.com', role: 'admin' }, 200));

    navigateTo('/events');
    renderApp();

    const eventsLink = await screen.findByRole('link', { name: /^events$/i });
    expect(eventsLink).toHaveAttribute('aria-current', 'page');

    fireEvent.click(screen.getByRole('link', { name: /my bookings/i }));
    expect(window.location.pathname).toBe('/bookings');
    expect(screen.getByRole('heading', { name: /my bookings/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /my bookings/i })).toHaveAttribute('aria-current', 'page');

    fireEvent.click(screen.getByRole('link', { name: /^admin$/i }));
    expect(window.location.pathname).toBe('/admin');
    expect(screen.getByRole('heading', { name: /admin console/i })).toBeInTheDocument();

    window.history.replaceState({}, '', '/events');
    fireEvent(window, new PopStateEvent('popstate'));
    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();
  });

  it('returns regular users from unauthorized /admin view back to /events via the action link', async () => {
    window.localStorage.setItem('eventhub_access_token', 'user.jwt.token');
    fetch.mockResolvedValueOnce(jsonResponse({ id: 2, email: 'user@example.com', role: 'user' }, 200));

    navigateTo('/admin');
    renderApp();

    expect(await screen.findByRole('alert')).toHaveTextContent(/insufficient permissions/i);
    fireEvent.click(screen.getByRole('link', { name: /return to events/i }));

    expect(window.location.pathname).toBe('/events');
    expect(screen.getByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();
  });

  it('fails closed when /api/auth/me returns an unrecognized role or storage throws', async () => {
    window.localStorage.setItem('eventhub_access_token', 'bad.role.token');
    fetch.mockResolvedValueOnce(jsonResponse({ id: 4, email: 'bad@example.com', role: 'superuser' }, 200));

    navigateTo('/events');
    const firstView = renderApp();

    await waitFor(() => {
      expect(window.location.pathname).toBe('/login');
    });
    expect(window.localStorage.getItem('eventhub_access_token')).toBeNull();
    firstView.unmount();

    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Storage disabled');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('Storage disabled');
    });

    navigateTo('/events');
    renderApp();
    await waitFor(() => {
      expect(window.location.pathname).toBe('/login');
    });
  });

  it('handles non-JSON or detail-less API error responses safely', async () => {
    fetch.mockResolvedValueOnce(new Response('Bad Gateway', { status: 400 }));

    navigateTo('/login');
    renderApp();

    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'buyer@example.com' } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: VALID_PASSWORD } });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/request could not be completed/i);
  });
});
