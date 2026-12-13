import { useCallback, useEffect, useState } from 'react';
import AuthForm from './components/AuthForm.jsx';
import { AdminWorkspace, BookingsWorkspace, EventsWorkspace } from './components/DashboardViews.jsx';
import Navbar from './components/Navbar.jsx';
import { fetchCurrentUser, loginUser, registerUser } from './services/authApi.js';
import { clearStoredToken, getStoredToken, storeToken } from './services/sessionStorage.js';

const AUTH_PATHS = new Set(['/login', '/register']);
const PROTECTED_PATHS = new Set(['/events', '/bookings', '/admin']);
const VALID_ROLES = new Set(['user', 'admin']);

function normalizePath(pathname) {
  if (!pathname || pathname === '/') {
    return '/';
  }
  return pathname.replace(/\/+$/, '') || '/';
}

function isVerifiedUser(candidate) {
  return Boolean(
    candidate &&
      typeof candidate.id === 'number' &&
      typeof candidate.email === 'string' &&
      VALID_ROLES.has(candidate.role),
  );
}

function getLandingPath(role) {
  return role === 'admin' ? '/admin' : '/events';
}

export default function App() {
  const [currentPath, setCurrentPath] = useState(() => normalizePath(window.location.pathname));
  const [user, setUser] = useState(null);
  const [authStatus, setAuthStatus] = useState(() => (getStoredToken() ? 'checking' : 'unauthenticated'));

  const navigate = useCallback((targetPath, { replace = false } = {}) => {
    const normalized = normalizePath(targetPath);
    if (normalizePath(window.location.pathname) !== normalized) {
      window.history[replace ? 'replaceState' : 'pushState']({}, '', normalized);
    }
    setCurrentPath(normalizePath(window.location.pathname));
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setAuthStatus('unauthenticated');
      return undefined;
    }

    let cancelled = false;
    fetchCurrentUser(token)
      .then((verifiedUser) => {
        if (cancelled) {
          return;
        }
        if (!isVerifiedUser(verifiedUser)) {
          throw new Error('Invalid user identity');
        }
        setUser(verifiedUser);
        setAuthStatus('authenticated');
      })
      .catch(() => {
        if (!cancelled) {
          clearStoredToken();
          setUser(null);
          setAuthStatus('unauthenticated');
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (authStatus === 'unauthenticated') {
      if (currentPath === '/' || PROTECTED_PATHS.has(currentPath) || !AUTH_PATHS.has(currentPath)) {
        navigate(currentPath === '/bookings' ? '/login?next=bookings' : '/login', { replace: true });
      }
    } else if (authStatus === 'authenticated') {
      if (currentPath === '/' || AUTH_PATHS.has(currentPath)) {
        navigate(getLandingPath(user?.role), { replace: true });
      }
    }
  }, [authStatus, currentPath, navigate, user?.role]);

  const handleRegister = async ({ email, password }) => {
    const account = await registerUser({ email, password });
    return {
      account,
      message: `Account created for ${account.email}. You can now sign in.`,
    };
  };

  const handleLogin = async ({ email, password }) => {
    const session = await loginUser({ email, password });
    if (!session?.access_token || !isVerifiedUser(session)) {
      throw new Error('Authentication response was incomplete. Please try again.');
    }
    storeToken(session.access_token);
    setUser({ id: session.id, email: session.email, role: session.role });
    setAuthStatus('authenticated');
    const returnToBookings = new URLSearchParams(window.location.search).get('next') === 'bookings';
    navigate(returnToBookings ? '/bookings' : getLandingPath(session.role));
  };

  const handleLogout = useCallback(() => {
    clearStoredToken();
    setUser(null);
    setAuthStatus('unauthenticated');
    navigate('/login');
  }, [navigate]);

  const renderContent = () => {
    if (authStatus === 'checking') {
      return (
        <div
          role="status"
          className="liquid-panel mx-auto max-w-md rounded-3xl p-8 text-center"
        >
          <p className="text-sm font-medium text-slate-700">Verifying your session...</p>
        </div>
      );
    }

    if (authStatus === 'unauthenticated') {
      const mode = currentPath === '/register' ? 'register' : 'login';
      return (
        <AuthForm
          key={mode}
          mode={mode}
          onSubmit={mode === 'register' ? handleRegister : handleLogin}
          onNavigate={navigate}
        />
      );
    }

    if (currentPath === '/bookings') {
      return <BookingsWorkspace onNavigate={navigate} onUnauthorized={handleLogout} />;
    }

    if (currentPath === '/admin') {
      return <AdminWorkspace user={user} onNavigate={navigate} onUnauthorized={handleLogout} />;
    }

    return <EventsWorkspace onUnauthorized={handleLogout} />;
  };

  return (
    <div className="relative min-h-screen text-slate-900">
      <div className="ambient-canvas" aria-hidden="true">
        <div className="ambient-orb ambient-orb--one" />
        <div className="ambient-orb ambient-orb--two" />
        <div className="ambient-orb ambient-orb--three" />
      </div>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-indigo-600 focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-sky-300"
      >
        Skip to main content
      </a>
      <Navbar user={user} currentPath={currentPath} onNavigate={navigate} onLogout={handleLogout} />
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-7xl px-4 py-6 focus:outline-none sm:px-8 lg:py-8">
        {renderContent()}
      </main>
    </div>
  );
}
