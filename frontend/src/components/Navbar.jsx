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
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-8">
        <div className="flex items-center gap-2.5">
          <svg aria-hidden="true" width="36" height="36" viewBox="0 0 36 36">
            <rect width="36" height="36" rx="11" fill="#194cdb"/>
            <g transform="rotate(-14 18 18)">
              <path fill="white" d="M6 10h24v5a3 3 0 0 0 0 6v5H6v-5a3 3 0 0 0 0-6z"/>
              <path stroke="#194cdb" strokeWidth="2" strokeDasharray="3 2" d="M22 10v16"/>
            </g>
          </svg>
          <h1 className="text-2xl font-bold tracking-[-.055em]">EventHub</h1>
          <p className="sr-only">Live event ticketing &amp; seat management</p>
        </div>
        {user && (
          <>
            <nav aria-label="Primary navigation" className="order-last flex w-full gap-1 sm:order-none sm:w-auto">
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
            </nav>
            <div className="flex min-w-0 items-center gap-3">
              <div className="hidden items-center gap-2 text-sm lg:flex">
                <span title={user.email} className="max-w-60 truncate font-medium text-slate-700">{user.email}</span>
                <span
                  className={`rounded-full px-2 text-xs py-0.5 font-semibold uppercase tracking-wide ${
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
            </div>
          </>
        )}
      </div>
    </header>
  );
}
