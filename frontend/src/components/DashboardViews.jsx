export function EventsWorkspace() {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Upcoming Events</h2>
          <p className="mt-1 text-sm text-slate-600">
            Browse upcoming live events and reserve available seats.
          </p>
        </div>
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
          Authenticated Session
        </span>
      </div>
      <p className="mt-5 text-sm text-slate-600">
        Event browsing, search filters, and ticket booking controls are ready to connect in the next phase.
      </p>
    </section>
  );
}

export function BookingsWorkspace() {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <h2 className="text-2xl font-bold tracking-tight text-slate-900">My Bookings</h2>
      <p className="mt-1 text-sm text-slate-600">
        View your reservation history and manage upcoming bookings.
      </p>
      <p className="mt-5 text-sm text-slate-600">
        Confirmed and cancelled ticket history will be displayed here in the bookings phase.
      </p>
    </section>
  );
}

export function AdminWorkspace({ user, onNavigate }) {
  if (user.role !== 'admin') {
    return (
      <section className="mx-auto max-w-xl rounded-2xl border border-rose-200 bg-white p-6 shadow-sm sm:p-8">
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          Insufficient permissions. You are not authorized to access administrator controls.
        </div>
        <div className="mt-5">
          <a
            href="/events"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/events');
            }}
            className="inline-flex rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            Return to events
          </a>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Admin Console</h2>
          <p className="mt-1 text-sm text-slate-600">
            Manage events, pricing, schedules, and seat capacity for {user.email}.
          </p>
        </div>
        <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
          Administrator
        </span>
      </div>
      <p className="mt-5 text-sm text-slate-600">
        Event creation, updates, deletion, and seat management controls will appear here.
      </p>
    </section>
  );
}
