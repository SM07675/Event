export default function Navbar({ user, currentPath, onNavigate, onLogout }) {
  const handleLinkClick = (event, path) => {
    event.preventDefault();
    onNavigate(path);
  };

  const navLinkClass = (path) =>
    `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
      currentPath === path
        ? 'bg-indigo-50 text-indigo-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white shadow-sm">
            EH
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">EventHub</h1>
            <p className="text-xs text-slate-500">Live event ticketing &amp; seat management</p>
          </div>
        </div>

        <nav aria-label="Primary navigation" className="flex flex-wrap items-center gap-2 sm:gap-3">
          {user ? (
            <>
              <a href="/events" onClick={(e) => handleLinkClick(e, '/events')} className={navLinkClass('/events')}>
                Events
              </a>
              <a href="/bookings" onClick={(e) => handleLinkClick(e, '/bookings')} className={navLinkClass('/bookings')}>
                My Bookings
              </a>
              {user.role === 'admin' && (
                <a href="/admin" onClick={(e) => handleLinkClick(e, '/admin')} className={navLinkClass('/admin')}>
                  Admin
                </a>
              )}
              <div className="hidden h-5 w-px bg-slate-200 sm:block" aria-hidden="true" />
              <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs">
                <span className="font-medium text-slate-700">{user.email}</span>
                <span
                  className={`rounded-full px-2 py-0.5 font-semibold uppercase tracking-wide ${
                    user.role === 'admin'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-indigo-100 text-indigo-700'
                  }`}
                >
                  {user.role}
                </span>
              </div>
              <button
                type="button"
                onClick={onLogout}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                Log out
              </button>
            </>
          ) : (
            <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600">
              Account Portal
            </span>
          )}
        </nav>
      </div>
    </header>
  );
}
