import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from '../helpers/renderApp.jsx';

const API_BASE = 'http://127.0.0.1:8000';
const ADMIN_PASS = 'AdminRedirect!2027';
const USER_PASS = 'RegularUser!2027';

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Phase 24.1 RED: role-based post-login redirection and authorization boundaries', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.history.replaceState({}, '', '/');
    vi.stubEnv('VITE_API_BASE_URL', API_BASE);
    vi.stubGlobal('fetch', vi.fn());
  });

  it('automatically redirects administrators to /admin immediately after login', async () => {
    fetch.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname === '/api/auth/login') {
        return jsonResponse({
          id: 1,
          email: 'root.admin@example.com',
          role: 'admin',
          access_token: 'admin.jwt.token',
          token_type: 'bearer',
        });
      }
      if (url.pathname === '/api/events') {
        return jsonResponse([]);
      }
      return jsonResponse({ detail: 'Not Found' }, 404);
    });

    window.history.replaceState({}, '', '/login');
    renderApp();

    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'root.admin@example.com' } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: ADMIN_PASS } });
    fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }));

    await waitFor(() => {
      expect(window.location.pathname).toBe('/admin');
    });
    expect(await screen.findByRole('heading', { name: /admin console/i })).toBeInTheDocument();
  });

  it('redirects already-authenticated admins away from /, /login, and /register to /admin while still allowing explicit /events navigation', async () => {
    window.localStorage.setItem('eventhub_access_token', 'admin.jwt.token');
    fetch.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname === '/api/auth/me') {
        return jsonResponse({ id: 1, email: 'root.admin@example.com', role: 'admin' });
      }
      if (url.pathname === '/api/events') {
        return jsonResponse([]);
      }
      return jsonResponse({ detail: 'Not Found' }, 404);
    });

    window.history.replaceState({}, '', '/login');
    const view = renderApp();
    await waitFor(() => {
      expect(window.location.pathname).toBe('/admin');
    });
    expect(await screen.findByRole('heading', { name: /admin console/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: /^events$/i }));
    await waitFor(() => {
      expect(window.location.pathname).toBe('/events');
    });
    expect(await screen.findByRole('heading', { name: /^upcoming events$/i })).toBeInTheDocument();
    view.unmount();

    window.history.replaceState({}, '', '/register');
    const regView = renderApp();
    await waitFor(() => {
      expect(window.location.pathname).toBe('/admin');
    });
    regView.unmount();
  });

  it('redirects regular users to /events, hides admin link, and blocks /admin access', async () => {
    fetch.mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname === '/api/auth/login') {
        return jsonResponse({
          id: 2,
          email: 'regular.user@example.com',
          role: 'user',
          access_token: 'user.jwt.token',
          token_type: 'bearer',
        });
      }
      if (url.pathname === '/api/auth/me') {
        return jsonResponse({ id: 2, email: 'regular.user@example.com', role: 'user' });
      }
      if (url.pathname === '/api/events') {
        return jsonResponse([]);
      }
      return jsonResponse({ detail: 'Not Found' }, 404);
    });

    window.history.replaceState({}, '', '/login');
    const loginView = renderApp();
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'regular.user@example.com' } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: USER_PASS } });
    fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }));

    await waitFor(() => {
      expect(window.location.pathname).toBe('/events');
    });
    expect(screen.queryByRole('link', { name: /^admin$/i })).not.toBeInTheDocument();
    loginView.unmount();

    window.history.replaceState({}, '', '/admin');
    renderApp();
    expect(await screen.findByRole('alert')).toHaveTextContent(/insufficient permissions/i);
  });
});
