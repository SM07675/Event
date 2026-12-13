import { useEffect, useState } from 'react';
import AppLink from './ui/AppLink.jsx';

const NAV_ITEMS = [
  {
    href: '/events',
    label: 'Events',
    adminOnly: false,
    iconPath: 'M3 5h18v16H3zM8 3v4m8-4v4M3 10h18',
  },
  {
    href: '/bookings',
    label: 'My Bookings',
    adminOnly: false,
    iconPath: 'M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4zM15 6v2m0 3v2m0 3v2',
  },
  {
    href: '/admin',
    label: 'Admin',
    adminOnly: true,
    iconPath: 'M12 3l7 4v5c0 5-3.5 8.5-7 9-3.5-.5-7-4-7-9V7l7-4z',
  },
];

function getInitials(email) {
  if (!email) return 'U';
  const local = email.split('@')[0] || 'U';
  const parts = local.split(/[._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return local.slice(0, 2).toUpperCase();
}

export default function Navbar({ user, currentPath, onNavigate, onLogout }) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navLinkClass = (path) =>
    `inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${
      currentPath === path
        ? 'text-sky-900'
        : 'text-slate-700 hover:bg-white/60 hover:text-sky-900'
    }`;

  const visibleItems = user
    ? NAV_ITEMS.filter((item) => !item.adminOnly || user.role === 'admin')
    : [];

  const handleBrandClick = (event) => {
    if (user && onNavigate) {
      event.preventDefault();
      onNavigate(user.role === 'admin' ? '/admin' : '/events');
    }
  };

  return (
    <header className="app-nav sticky top-0 z-30">
      <div
        className={`liquid glass-reflection app-nav-shell mx-auto flex flex-wrap items-center justify-between gap-2 px-3 py-1 transition-shadow sm:px-4 ${
          scrolled ? 'app-nav-shell--scrolled' : ''
        }`}
      >
        <a
          href={user ? (user.role === 'admin' ? '/admin' : '/events') : '/'}
          onClick={handleBrandClick}
          className="group flex items-center gap-2.5 rounded-full px-1 py-0.5 transition-transform hover:scale-[1.015] focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
        >
          <span className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-2xl border border-white/90 bg-gradient-to-br from-sky-200 via-sky-400 to-cyan-500 shadow-[inset_0_1.5px_1px_rgba(255,255,255,0.95),0_4px_16px_rgba(14,165,233,0.34)] transition-transform group-hover:scale-105">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-1 top-0.5 h-3.5 rounded-full bg-gradient-to-b from-white/80 to-transparent"
            />
            <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" className="relative -rotate-12 text-slate-950">
              <path
                d="M3.5 7.5A2 2 0 0 1 5.5 5.5h13a2 2 0 0 1 2 2v2.2a2.3 2.3 0 0 0 0 4.6v2.2a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-2.2a2.3 2.3 0 0 0 0-4.6V7.5Z"
                fill="currentColor"
              />
              <path d="M14.5 6.5v11" stroke="#e0f2fe" strokeWidth="1.6" strokeDasharray="2.2 2.2" strokeLinecap="round" />
              <circle cx="9.2" cy="12" r="1.4" fill="#e0f2fe" />
            </svg>
          </span>
          <h1 className="text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl">
            <span>Event</span><span className="text-sky-700">Hub</span>
          </h1>
          <p className="sr-only">Live event ticketing &amp; seat management</p>
        </a>

        {user ? (
          <>
            <nav
              aria-label="Primary navigation"
              className="order-last flex w-full items-center gap-1 rounded-full bg-sky-900/[0.07] p-1 shadow-[inset_0_1px_2px_rgba(14,116,144,0.12)] sm:order-none sm:w-auto"
            >
              {visibleItems.map((item) => (
                <AppLink
                  key={item.href}
                  href={item.href}
                  onNavigate={onNavigate}
                  isActive={currentPath === item.href}
                  className={navLinkClass(item.href)}
                >
                  <svg
                    aria-hidden="true"
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="hidden shrink-0 sm:block"
                  >
                    <path d={item.iconPath} />
                  </svg>
                  <span>{item.label}</span>
                </AppLink>
              ))}
            </nav>

            <div className="flex min-w-0 items-center gap-3">
              <div className="hidden items-center gap-2.5 text-sm xl:flex">
                <span
                  aria-hidden="true"
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-white/90 bg-gradient-to-b from-sky-200 via-sky-300 to-sky-400 text-xs font-bold text-slate-950 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_2px_8px_rgba(14,165,233,0.28)]"
                >
                  {getInitials(user.email)}
                </span>
                <span title={user.email} className="max-w-44 truncate font-semibold text-slate-800">
                  {user.email}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                    user.role === 'admin'
                      ? 'border border-amber-400/50 bg-amber-100/90 text-amber-900'
                      : 'border border-sky-400/50 bg-sky-100/90 text-sky-900'
                  }`}
                >
                  {user.role}
                </span>
              </div>

              <span className="hidden h-5 w-px bg-sky-900/15 xl:block" aria-hidden="true" />

              <button
                type="button"
                onClick={onLogout}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-white/85 bg-white/65 px-3.5 py-1.5 text-sm font-semibold text-slate-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_2px_10px_rgba(14,116,144,0.1)] transition hover:border-white hover:bg-white/90 hover:text-sky-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 sm:min-h-9"
              >
                <svg
                  aria-hidden="true"
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
                </svg>
                <span>Log out</span>
              </button>
            </div>
          </>
        ) : (
          <div className="hidden items-center gap-2 rounded-full border border-white/80 bg-white/60 px-3.5 py-1.5 text-xs font-semibold text-sky-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] sm:flex">
            <span className="h-2 w-2 rounded-full bg-sky-500 shadow-[0_0_8px_#38bdf8]" aria-hidden="true" />
            <span>Liquid Glass Ticketing</span>
          </div>
        )}
      </div>
    </header>
  );
}
