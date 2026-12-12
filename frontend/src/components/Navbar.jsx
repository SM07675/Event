import AppLink from './ui/AppLink.jsx';

const NAV_ITEMS = [
  { href: '/events', label: 'Events', adminOnly: false },
  { href: '/bookings', label: 'My Bookings', adminOnly: false },
  { href: '/admin', label: 'Admin', adminOnly: true },
];

export default function Navbar({ user, currentPath, onNavigate, onLogout }) {
  const navLinkClass = (path) =>
    `rounded-lg px-3 py-2 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
      currentPath === path
        ? 'bg-indigo-50 text-indigo-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  const visibleItems = user
    ? NAV_ITEMS.filter((item) => !item.adminOnly || user.role === 'admin')
    : [];

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/75 bg-white/80 backdrop-blur-xl shadow-xs">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-indigo-700 text-sm font-bold text-white shadow-sm shadow-indigo-500/20">
            EH
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">EventHub</h1>
            <p className="text-xs text-slate-600">Live event ticketing &amp; seat management</p>
          </div>
        </div>

        <nav aria-label="Primary navigation" className="flex flex-wrap items-center gap-2 sm:gap-3">
          {user ? (
            <>
              {visibleItems.map((item) => (
                <AppLink
                  key={item.href}
                  href={item.href}
                  onNavigate={onNavigate}
                  isActive={currentPath === item.href}
                  className={navLinkClass(item.href)}
                >
                  {item.label}
                </AppLink>
              ))}
              <div className="hidden h-5 w-px bg-slate-200 sm:block" aria-hidden="true" />
              <div className="flex items-center gap-2 rounded-full border border-slate-200/90 bg-white/80 px-3 py-1 text-xs shadow-2xs">
                <span className="max-w-44 truncate font-medium text-slate-700 sm:max-w-none">{user.email}</span>
                <span
                  className={`rounded-full px-2 py-0.5 font-semibold uppercase tracking-wide ${
                    user.role === 'admin'
                      ? 'bg-amber-100 text-amber-900'
                      : 'bg-indigo-100 text-indigo-800'
                  }`}
                >
                  {user.role}
                </span>
              </div>
              <button
                type="button"
                onClick={onLogout}
                className="min-h-10 rounded-lg border border-slate-300 bg-white/90 px-3.5 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 sm:min-h-9"
              >
                Log out
              </button>
            </>
          ) : (
            <span className="rounded-full border border-slate-200/90 bg-white/80 px-3 py-1 text-xs font-medium text-slate-700 shadow-2xs">
              Account Portal
            </span>
          )}
        </nav>
      </div>
    </header>
  );
}
