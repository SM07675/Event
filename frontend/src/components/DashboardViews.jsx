import AdminDashboard from './AdminDashboard.jsx';
import EventsDashboard from './EventsDashboard.jsx';
import MyBookingsPage from './MyBookingsPage.jsx';
import Alert from './ui/Alert.jsx';
import AppLink from './ui/AppLink.jsx';

export function EventsWorkspace({ onUnauthorized }) {
  return <EventsDashboard onUnauthorized={onUnauthorized} />;
}

export function BookingsWorkspace({ onNavigate, onUnauthorized }) {
  return <MyBookingsPage onNavigate={onNavigate} onUnauthorized={onUnauthorized} />;
}

export function AdminWorkspace({ user, onNavigate, onUnauthorized }) {
  if (user.role !== 'admin') {
    return (
      <section className="mx-auto max-w-xl rounded-2xl border border-rose-200 bg-white p-6 shadow-sm sm:p-8">
        <Alert variant="error">
          Insufficient permissions. You are not authorized to access administrator controls.
        </Alert>
        <div className="mt-5">
          <AppLink
            href="/events"
            onNavigate={onNavigate}
            className="inline-flex rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            Return to events
          </AppLink>
        </div>
      </section>
    );
  }

  return <AdminDashboard user={user} onUnauthorized={onUnauthorized} />;
}
