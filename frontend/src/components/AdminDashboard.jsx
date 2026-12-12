import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchUpcomingEvents } from '../services/eventsApi.js';
import { getStoredToken } from '../services/sessionStorage.js';
import AdminAddSeatsDialog from './AdminAddSeatsDialog.jsx';
import AdminDeleteEventDialog from './AdminDeleteEventDialog.jsx';
import AdminEventFormDialog from './AdminEventFormDialog.jsx';
import AdminEventTableRow from './AdminEventTableRow.jsx';
import Alert from './ui/Alert.jsx';
import CardSkeletonGrid from './ui/CardSkeletonGrid.jsx';

export default function AdminDashboard({ user, onUnauthorized }) {
  const [events, setEvents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const [formDialogState, setFormDialogState] = useState({ open: false, event: null });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [addSeatsTarget, setAddSeatsTarget] = useState(null);
  const mountedRef = useRef(true);

  const loadEvents = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) {
        setIsLoading(true);
        setErrorMessage('');
      }
      try {
        const data = await fetchUpcomingEvents(getStoredToken());
        if (mountedRef.current) {
          setEvents(Array.isArray(data) ? data : []);
          setIsLoading(false);
        }
        return true;
      } catch (apiError) {
        if (!mountedRef.current) {
          return false;
        }
        if (apiError?.status === 401) {
          onUnauthorized?.();
          return false;
        }
        setErrorMessage(apiError?.message || 'Unable to load events.');
        setIsLoading(false);
        return false;
      }
    },
    [onUnauthorized],
  );

  useEffect(() => {
    mountedRef.current = true;
    loadEvents();
    return () => {
      mountedRef.current = false;
    };
  }, [loadEvents]);

  const handleOpenCreate = useCallback(() => {
    setStatusMessage('');
    setFormDialogState({ open: true, event: null });
  }, []);

  const handleOpenEdit = useCallback((event) => {
    setStatusMessage('');
    setFormDialogState({ open: true, event });
  }, []);

  const handleOpenAddSeats = useCallback((event) => {
    setStatusMessage('');
    setAddSeatsTarget(event);
  }, []);

  const handleOpenDelete = useCallback((event) => {
    setStatusMessage('');
    setDeleteTarget(event);
  }, []);

  const handleCloseForm = useCallback(() => {
    setFormDialogState({ open: false, event: null });
  }, []);

  const handleCloseDelete = useCallback(() => {
    setDeleteTarget(null);
  }, []);

  const handleCloseAddSeats = useCallback(() => {
    setAddSeatsTarget(null);
  }, []);

  const handleEventSaved = useCallback(
    async (savedEvent, action) => {
      await loadEvents({ silent: true });
      if (!mountedRef.current) {
        return;
      }
      setFormDialogState({ open: false, event: null });
      setStatusMessage(
        action === 'created'
          ? `Event ${savedEvent.event_code} created successfully.`
          : `Event ${savedEvent.event_code} updated successfully.`,
      );
    },
    [loadEvents],
  );

  const handleEventDeleted = useCallback(
    async (deletedEvent) => {
      await loadEvents({ silent: true });
      if (!mountedRef.current) {
        return;
      }
      setDeleteTarget(null);
      setStatusMessage(`Event ${deletedEvent.event_code} deleted successfully.`);
    },
    [loadEvents],
  );

  const handleSeatsAdded = useCallback(
    async (updatedEvent, addedCount) => {
      await loadEvents({ silent: true });
      if (!mountedRef.current) {
        return;
      }
      setAddSeatsTarget(null);
      const seatWord = addedCount === 1 ? 'seat' : 'seats';
      setStatusMessage(
        `Added ${addedCount} ${seatWord} to ${updatedEvent.event_code} (${updatedEvent.available_seats} now available).`,
      );
    },
    [loadEvents],
  );

  const { totalSeats, soldOutCount } = useMemo(() => {
    let seats = 0;
    let soldOut = 0;
    for (const item of events) {
      seats += Number(item.available_seats) || 0;
      if (item.available_seats === 0) {
        soldOut += 1;
      }
    }
    return { totalSeats: seats, soldOutCount: soldOut };
  }, [events]);

  return (
    <div className="space-y-6">
      <section className="eh-glass-panel rounded-3xl border border-white/80 p-6 shadow-sm ring-1 ring-slate-200/75 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">Admin Console</h2>
              <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">
                Administrator
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Manage events, pricing, schedules, and seat capacity for {user.email}.
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
          >
            Create event
          </button>
        </div>

        <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200/80 bg-white/75 px-4 py-3.5 shadow-2xs">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-600">Upcoming Events</dt>
            <dd className="mt-1 text-2xl font-bold text-slate-900">{events.length}</dd>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white/75 px-4 py-3.5 shadow-2xs">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-600">Total Available Seats</dt>
            <dd className="mt-1 text-2xl font-bold text-slate-900">{totalSeats}</dd>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white/75 px-4 py-3.5 shadow-2xs">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-600">Sold-Out Events</dt>
            <dd className="mt-1 text-2xl font-bold text-slate-900">{soldOutCount}</dd>
          </div>
        </dl>
      </section>

      {statusMessage && <Alert variant="success">{statusMessage}</Alert>}
      {errorMessage && (
        <Alert variant="error" className="flex flex-wrap items-center justify-between gap-3">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => loadEvents()}
            className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
          >
            Retry
          </button>
        </Alert>
      )}

      {isLoading ? (
        <div className="space-y-4">
          <div
            role="status"
            className="rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-3 text-sm font-medium text-indigo-800"
          >
            Loading events...
          </div>
          <CardSkeletonGrid />
        </div>
      ) : events.length === 0 ? (
        !errorMessage && (
          <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center shadow-sm">
            <h3 className="text-lg font-semibold text-slate-900">No events scheduled yet.</h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Create your first event to start managing tickets and seat capacity.
            </p>
            <div className="mt-5">
              <button
                type="button"
                onClick={handleOpenCreate}
                className="inline-flex rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                Create your first event
              </button>
            </div>
          </section>
        )
      ) : (
        <section className="eh-glass-card overflow-hidden rounded-3xl border border-white/80 shadow-sm ring-1 ring-slate-200/75">
          <div className="w-full md:overflow-x-auto">
            <table className="w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="hidden bg-slate-50/90 text-xs font-semibold uppercase tracking-wide text-slate-600 md:table-header-group">
                <tr>
                  <th scope="col" className="px-5 py-3.5">
                    Event
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Venue &amp; Category
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Date &amp; Time
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Price
                  </th>
                  <th scope="col" className="px-5 py-3.5">
                    Available Seats
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 bg-transparent md:divide-y md:divide-slate-100">
                {events.map((eventItem) => (
                  <AdminEventTableRow
                    key={eventItem.id}
                    eventItem={eventItem}
                    onAddSeats={handleOpenAddSeats}
                    onEdit={handleOpenEdit}
                    onDelete={handleOpenDelete}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {formDialogState.open && (
        <AdminEventFormDialog
          event={formDialogState.event}
          onClose={handleCloseForm}
          onSaved={handleEventSaved}
          onUnauthorized={onUnauthorized}
        />
      )}

      {deleteTarget && (
        <AdminDeleteEventDialog
          event={deleteTarget}
          onClose={handleCloseDelete}
          onDeleted={handleEventDeleted}
          onUnauthorized={onUnauthorized}
        />
      )}

      {addSeatsTarget && (
        <AdminAddSeatsDialog
          event={addSeatsTarget}
          onClose={handleCloseAddSeats}
          onSeatsAdded={handleSeatsAdded}
          onUnauthorized={onUnauthorized}
        />
      )}
    </div>
  );
}
