import { fireEvent, screen, waitFor, within } from '@testing-library/react';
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

function storedSessionValues() {
  const values = [];
  for (let i = 0; i < window.localStorage.length; i += 1) {
    const key = window.localStorage.key(i);
    values.push(window.localStorage.getItem(key) || '');
  }
  for (let i = 0; i < window.sessionStorage.length; i += 1) {
    const key = window.sessionStorage.key(i);
    values.push(window.sessionStorage.getItem(key) || '');
  }
  return values;
}

async function establishSession({ id, email, role, token }) {
  fetch.mockResolvedValueOnce(
    jsonResponse({
      id,
      email,
      role,
      access_token: token,
      token_type: 'bearer',
    }),
  );

  navigateTo('/login');
  const loginView = renderApp();
  fireEvent.change(screen.getByLabelText(/email/i), { target: { value: email } });
  fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: VALID_PASSWORD } });
  fireEvent.click(screen.getByRole('button', { name: /sign in|log in/i }));

  await waitFor(() => {
    expect(window.location.pathname).toBe(role === 'admin' ? '/admin' : '/events');
  });
  loginView.unmount();
}

describe('Phase 17 RED: frontend authentication and session management', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    navigateTo('/');
    vi.stubEnv('VITE_API_BASE_URL', API_BASE);
    vi.stubGlobal('fetch', vi.fn());
  });

  it('renders the login form with accessible email, password, submit, and register navigation', () => {
    navigateTo('/login');
    renderApp();

    expect(screen.getByRole('heading', { name: /sign in|log in/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^password$/i)).toHaveAttribute('type', 'password');
    expect(screen.getByRole('button', { name: /sign in|log in/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /register|create account/i })).toBeInTheDocument();
  });

  it('renders the registration form with accessible email, password, submit, and login navigation', () => {
    navigateTo('/register');
    renderApp();

    expect(screen.getByRole('heading', { name: /register|create account/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^password$/i)).toHaveAttribute('type', 'password');
    expect(screen.getByRole('button', { name: /register|create account/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /sign in|log in/i })).toBeInTheDocument();
  });

  it('validates required email and password fields on login and registration without calling the API', () => {
    navigateTo('/login');
    const loginView = renderApp();

    fireEvent.click(screen.getByRole('button', { name: /sign in|log in/i }));
    expect(screen.getByText(/email is required|enter your email/i)).toBeInTheDocument();
    expect(screen.getByText(/password is required|enter your password/i)).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();

    loginView.unmount();

    navigateTo('/register');
    renderApp();

    fireEvent.click(screen.getByRole('button', { name: /register|create account/i }));
    expect(screen.getByText(/email is required|enter your email/i)).toBeInTheDocument();
    expect(screen.getByText(/password is required|enter your password/i)).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('rejects invalid email addresses on registration and login without calling the API', () => {
    navigateTo('/register');
    const regView = renderApp();

    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'invalid-email' } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: VALID_PASSWORD } });
    fireEvent.click(screen.getByRole('button', { name: /register|create account/i }));

    expect(screen.getByText(/valid email/i)).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
    regView.unmount();

    navigateTo('/login');
    renderApp();

    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'missing-domain@' } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: VALID_PASSWORD } });
    fireEvent.click(screen.getByRole('button', { name: /sign in|log in/i }));

    expect(screen.getByText(/valid email/i)).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('enforces backend password length bounds (12-128 on registration, 1-128 on login)', async () => {
    navigateTo('/register');
    const view = renderApp();

    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'attendee@example.com' } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: 'TooShort11!' } });
    fireEvent.click(screen.getByRole('button', { name: /register|create account/i }));

    expect(screen.getByText(/at least 12 characters/i)).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: 'A'.repeat(129) } });
    fireEvent.click(screen.getByRole('button', { name: /register|create account/i }));

    expect(screen.getByText(/at most 128 characters|128 characters or fewer/i)).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();

    fetch.mockResolvedValueOnce(
      jsonResponse({ id: 1, email: 'attendee@example.com', role: 'user' }, 201),
    );
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: 'TwelveChar12' } });
    fireEvent.click(screen.getByRole('button', { name: /register|create account/i }));

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledTimes(1);
    });

    view.unmount();
    fetch.mockClear();

    navigateTo('/login');
    renderApp();
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'attendee@example.com' } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: 'A'.repeat(129) } });
    fireEvent.click(screen.getByRole('button', { name: /sign in|log in/i }));

    expect(screen.getByText(/at most 128 characters|128 characters or fewer/i)).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('registers a user through POST /api/auth/register and never exposes the password', async () => {
    fetch.mockResolvedValueOnce(
      jsonResponse({ id: 7, email: 'newuser@example.com', role: 'user' }, 201),
    );

    navigateTo('/register');
    const { container } = renderApp();

    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'newuser@example.com' } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: VALID_PASSWORD } });
    fireEvent.click(screen.getByRole('button', { name: /register|create account/i }));

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        `${API_BASE}/api/auth/register`,
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ email: 'newuser@example.com', password: VALID_PASSWORD }),
        }),
      );
    });

    expect(await screen.findByText(/account created|registration successful/i)).toBeInTheDocument();
    expect(container.textContent).not.toContain(VALID_PASSWORD);
    expect(storedSessionValues().join(' ')).not.toContain(VALID_PASSWORD);
  });

  it('displays duplicate email conflicts returned by POST /api/auth/register', async () => {
    fetch.mockResolvedValueOnce(jsonResponse({ detail: 'Email is already registered' }, 409));

    navigateTo('/register');
    const { container } = renderApp();

    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'existing@example.com' } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: VALID_PASSWORD } });
    fireEvent.click(screen.getByRole('button', { name: /register|create account/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/email is already registered/i);
    expect(window.location.pathname).toBe('/register');
    expect(container.textContent).not.toContain(VALID_PASSWORD);
  });

  it('logs in through POST /api/auth/login, stores JWT session safely, and redirects to events', async () => {
    fetch.mockResolvedValueOnce(
      jsonResponse({
        id: 11,
        email: 'buyer@example.com',
        role: 'user',
        access_token: 'jwt.token.value',
        token_type: 'bearer',
      }),
    );

    navigateTo('/login');
    const { container } = renderApp();

    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'buyer@example.com' } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: VALID_PASSWORD } });
    fireEvent.click(screen.getByRole('button', { name: /sign in|log in/i }));

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        `${API_BASE}/api/auth/login`,
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ email: 'buyer@example.com', password: VALID_PASSWORD }),
        }),
      );
    });

    await waitFor(() => {
      expect(window.location.pathname).toBe('/events');
    });
    expect(screen.getByText(/buyer@example.com/i)).toBeInTheDocument();
    expect(storedSessionValues().join(' ')).toContain('jwt.token.value');
    expect(storedSessionValues().join(' ')).not.toContain(VALID_PASSWORD);
    expect(container.textContent).not.toContain(VALID_PASSWORD);
  });

  it('handles 401 invalid credentials without storing a session or exposing the password', async () => {
    fetch.mockResolvedValueOnce(jsonResponse({ detail: 'Invalid email or password' }, 401));

    navigateTo('/login');
    const { container } = renderApp();

    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'buyer@example.com' } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: VALID_PASSWORD } });
    fireEvent.click(screen.getByRole('button', { name: /sign in|log in/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/invalid email or password/i);
    expect(storedSessionValues()).toEqual([]);
    expect(window.location.pathname).toBe('/login');
    expect(container.textContent).not.toContain(VALID_PASSWORD);
  });

  it('restores a valid JWT session via GET /api/auth/me and clears expired tokens', async () => {
    await establishSession({
      id: 3,
      email: 'session@example.com',
      role: 'user',
      token: 'persisted.jwt.token',
    });

    fetch.mockResolvedValueOnce(jsonResponse({ id: 3, email: 'session@example.com', role: 'user' }, 200));
    const restoredView = renderApp();

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        `${API_BASE}/api/auth/me`,
        expect.objectContaining({
          headers: expect.objectContaining({ Authorization: 'Bearer persisted.jwt.token' }),
        }),
      );
    });
    expect(await screen.findByText(/session@example.com/i)).toBeInTheDocument();
    restoredView.unmount();

    fetch.mockResolvedValueOnce(jsonResponse({ detail: 'Invalid or missing authentication token' }, 401));
    navigateTo('/events');
    renderApp();

    await waitFor(() => {
      expect(window.location.pathname).toBe('/login');
    });
    expect(storedSessionValues().join(' ')).not.toContain('persisted.jwt.token');
  });

  it('redirects already-authenticated users away from /login and /register', async () => {
    await establishSession({
      id: 5,
      email: 'signedin@example.com',
      role: 'user',
      token: 'active.jwt.token',
    });

    fetch.mockResolvedValueOnce(jsonResponse({ id: 5, email: 'signedin@example.com', role: 'user' }, 200));
    navigateTo('/login');
    const loginView = renderApp();

    await waitFor(() => {
      expect(window.location.pathname).toBe('/events');
    });
    loginView.unmount();

    fetch.mockResolvedValueOnce(jsonResponse({ id: 5, email: 'signedin@example.com', role: 'user' }, 200));
    navigateTo('/register');
    renderApp();

    await waitFor(() => {
      expect(window.location.pathname).toBe('/events');
    });
  });

  it('distinguishes regular user and administrator roles from the verified backend response', async () => {
    await establishSession({
      id: 8,
      email: 'regular@example.com',
      role: 'user',
      token: 'user.jwt.token',
    });

    fetch.mockResolvedValueOnce(jsonResponse({ id: 8, email: 'regular@example.com', role: 'user' }, 200));
    navigateTo('/events');
    const userView = renderApp();

    expect(await screen.findByText(/regular@example.com/i)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /admin/i })).not.toBeInTheDocument();
    userView.unmount();

    window.localStorage.clear();
    window.sessionStorage.clear();

    await establishSession({
      id: 1,
      email: 'admin@example.com',
      role: 'admin',
      token: 'admin.jwt.token',
    });

    fetch.mockResolvedValueOnce(jsonResponse({ id: 1, email: 'admin@example.com', role: 'admin' }, 200));
    navigateTo('/events');
    renderApp();

    expect(await screen.findByText(/admin@example.com/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /admin/i })).toBeInTheDocument();
  });

  it('enforces protected route access for unauthenticated, regular user, and admin visitors', async () => {
    navigateTo('/events');
    const unauthEvents = renderApp();

    await waitFor(() => {
      expect(window.location.pathname).toBe('/login');
    });
    unauthEvents.unmount();

    navigateTo('/admin');
    const unauthAdmin = renderApp();

    await waitFor(() => {
      expect(window.location.pathname).toBe('/login');
    });
    unauthAdmin.unmount();

    await establishSession({
      id: 9,
      email: 'regular@example.com',
      role: 'user',
      token: 'regular.jwt.token',
    });

    fetch.mockResolvedValueOnce(jsonResponse({ id: 9, email: 'regular@example.com', role: 'user' }, 200));
    navigateTo('/admin');
    const regularAdmin = renderApp();

    expect(await screen.findByRole('alert')).toHaveTextContent(/admin|insufficient permissions|not authorized/i);
    expect(screen.queryByRole('heading', { name: /admin/i })).not.toBeInTheDocument();
    regularAdmin.unmount();

    window.localStorage.clear();
    window.sessionStorage.clear();

    await establishSession({
      id: 1,
      email: 'admin@example.com',
      role: 'admin',
      token: 'admin.jwt.token',
    });

    fetch.mockResolvedValueOnce(jsonResponse({ id: 1, email: 'admin@example.com', role: 'admin' }, 200));
    navigateTo('/admin');
    renderApp();

    expect(await screen.findByRole('heading', { name: /admin/i })).toBeInTheDocument();
  });

  it('clears the JWT session and redirects to /login on logout', async () => {
    await establishSession({
      id: 5,
      email: 'buyer@example.com',
      role: 'user',
      token: 'active.jwt.token',
    });

    fetch.mockResolvedValueOnce(jsonResponse({ id: 5, email: 'buyer@example.com', role: 'user' }, 200));
    navigateTo('/events');
    const activeView = renderApp();

    const logoutButton = await screen.findByRole('button', { name: /log out|sign out/i });
    fireEvent.click(logoutButton);

    await waitFor(() => {
      expect(window.location.pathname).toBe('/login');
    });
    expect(storedSessionValues().join(' ')).not.toContain('active.jwt.token');
    expect(screen.queryByText(/buyer@example.com/i)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /sign in|log in/i })).toBeInTheDocument();
    activeView.unmount();

    navigateTo('/events');
    renderApp();
    await waitFor(() => {
      expect(window.location.pathname).toBe('/login');
    });
  });

  it('shows loading state and disables submission while an auth request is in flight', async () => {
    const pending = deferred();
    fetch.mockReturnValueOnce(pending.promise);

    navigateTo('/login');
    renderApp();

    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'buyer@example.com' } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: VALID_PASSWORD } });
    fireEvent.click(screen.getByRole('button', { name: /sign in|log in/i }));

    const loadingButton = screen.getByRole('button', { name: /signing in|logging in/i });
    expect(loadingButton).toBeDisabled();

    pending.resolve(
      jsonResponse({
        id: 1,
        email: 'buyer@example.com',
        role: 'user',
        access_token: 'jwt.done',
        token_type: 'bearer',
      }),
    );

    await waitFor(() => {
      expect(window.location.pathname).toBe('/events');
    });
  });

  it('prevents duplicate API requests when a form is submitted repeatedly while pending', async () => {
    const pending = deferred();
    fetch.mockReturnValueOnce(pending.promise);

    navigateTo('/register');
    const { container } = renderApp();

    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'repeat@example.com' } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: VALID_PASSWORD } });

    const submitButton = screen.getByRole('button', { name: /register|create account/i });
    const form = container.querySelector('form');
    fireEvent.click(submitButton);
    fireEvent.click(submitButton);
    if (form) {
      fireEvent.submit(form);
    }

    expect(fetch).toHaveBeenCalledTimes(1);

    pending.resolve(jsonResponse({ id: 2, email: 'repeat@example.com', role: 'user' }, 201));
    await screen.findByText(/account created|registration successful/i);
  });

  it('handles network failures, 500 server errors, and backend 422 validation responses safely', async () => {
    fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    navigateTo('/login');
    renderApp();

    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'buyer@example.com' } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: VALID_PASSWORD } });
    fireEvent.click(screen.getByRole('button', { name: /sign in|log in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/unable to connect|network error|try again/i);

    fetch.mockResolvedValueOnce(
      jsonResponse({ detail: [{ loc: ['body', 'email'], msg: 'value is not a valid email address', type: 'value_error' }] }, 422),
    );
    fireEvent.click(screen.getByRole('button', { name: /sign in|log in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/valid email/i);

    fetch.mockResolvedValueOnce(jsonResponse({ detail: 'Internal Server Error' }, 500));
    fireEvent.click(screen.getByRole('button', { name: /sign in|log in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/something went wrong|server error|try again/i);
  });

  it('associates accessible labels, aria-invalid, and error descriptions on invalid inputs', () => {
    navigateTo('/register');
    renderApp();

    fireEvent.click(screen.getByRole('button', { name: /register|create account/i }));

    const emailInput = screen.getByLabelText(/email/i);
    const passwordInput = screen.getByLabelText(/^password$/i);
    expect(emailInput).toHaveAttribute('aria-invalid', 'true');
    expect(passwordInput).toHaveAttribute('aria-invalid', 'true');

    const emailErrorId = emailInput.getAttribute('aria-describedby');
    const passwordErrorId = passwordInput.getAttribute('aria-describedby');
    expect(emailErrorId).toBeTruthy();
    expect(passwordErrorId).toBeTruthy();
    expect(document.getElementById(emailErrorId)).toHaveTextContent(/email/i);
    expect(document.getElementById(passwordErrorId)).toHaveTextContent(/password/i);
  });

  it('toggles password visibility without clearing the entered password', () => {
    navigateTo('/login');
    const { container } = renderApp();

    const formScope = within(container.querySelector('form') || container);
    const passwordInput = formScope.getByLabelText(/^password$/i);
    fireEvent.change(passwordInput, { target: { value: VALID_PASSWORD } });
    expect(passwordInput).toHaveAttribute('type', 'password');

    const showButton = formScope.getByRole('button', { name: /show password/i });
    expect(showButton).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(showButton);

    expect(passwordInput).toHaveAttribute('type', 'text');
    expect(passwordInput).toHaveValue(VALID_PASSWORD);

    const hideButton = formScope.getByRole('button', { name: /hide password/i });
    expect(hideButton).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(hideButton);

    expect(passwordInput).toHaveAttribute('type', 'password');
    expect(passwordInput).toHaveValue(VALID_PASSWORD);
  });
});
