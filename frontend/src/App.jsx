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

export default function App() {
  const [currentPath, setCurrentPath] = useState(() => normalizePath(window.location.pathname));
  const [user, setUser] = useState(null);
  const [authStatus, setAuthStatus] = useState(() => (getStoredToken() ? 'checking' : 'unauthenticated'));

  const navigate = useCallback((targetPath, { replace = false } = {}) => {
    const normalized = normalizePath(targetPath);
    if (normalizePath(window.location.pathname) !== normalized) {
      window.history[replace ? 'replaceState' : 'pushState']({}, '', normalized);
    }
    setCurrentPath(normalized);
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
        navigate('/login', { replace: true });
      }
    } else if (authStatus === 'authenticated') {
      if (currentPath === '/' || AUTH_PATHS.has(currentPath)) {
        navigate('/events', { replace: true });
      }
    }
  }, [authStatus, currentPath, navigate]);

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
    navigate('/events');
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
          className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm"
        >
          <p className="text-sm font-medium text-slate-600">Verifying your session...</p>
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
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-indigo-50/40 text-slate-900">
      <Navbar user={user} currentPath={currentPath} onNavigate={navigate} onLogout={handleLogout} />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">{renderContent()}</main>
    </div>
  );
}
