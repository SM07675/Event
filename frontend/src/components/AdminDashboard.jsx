import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchUpcomingEvents } from '../services/eventsApi.js';
import { getStoredToken } from '../services/sessionStorage.js';
import { formatTicketPrice } from '../utils/bookingValidation.js';
import { formatUtcDateTime } from '../utils/dateFormatting.js';
import AdminAddSeatsDialog from './AdminAddSeatsDialog.jsx';
import AdminDeleteEventDialog from './AdminDeleteEventDialog.jsx';
import AdminEventFormDialog from './AdminEventFormDialog.jsx';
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

  const handleOpenCreate = () => {
    setStatusMessage('');
    setFormDialogState({ open: true, event: null });
  };

  const handleOpenEdit = (event) => {
    setStatusMessage('');
    setFormDialogState({ open: true, event });
  };

  const handleCloseForm = () => {
    setFormDialogState({ open: false, event: null });
  };

  const handleEventSaved = async (savedEvent, action) => {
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
  };

  const handleEventDeleted = async (deletedEvent) => {
    await loadEvents({ silent: true });
    if (!mountedRef.current) {
      return;
    }
    setDeleteTarget(null);
    setStatusMessage(`Event ${deletedEvent.event_code} deleted successfully.`);
  };

  const handleSeatsAdded = async (updatedEvent, addedCount) => {
    await loadEvents({ silent: true });
    if (!mountedRef.current) {
      return;
    }
    setAddSeatsTarget(null);
    const seatWord = addedCount === 1 ? 'seat' : 'seats';
    setStatusMessage(
      `Added ${addedCount} ${seatWord} to ${updatedEvent.event_code} (${updatedEvent.available_seats} now available).`,
    );
  };

  const totalSeats = events.reduce((sum, item) => sum + (Number(item.available_seats) || 0), 0);
  const soldOutCount = events.filter((item) => item.available_seats === 0).length;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200/90 bg-white/95 p-6 shadow-sm backdrop-blur sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">Admin Console</h2>
              <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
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
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
          >
            Create event
          </button>
        </div>

        <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3">
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Upcoming Events</dt>
            <dd className="mt-1 text-2xl font-bold text-slate-900">{events.length}</dd>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3">
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Total Available Seats</dt>
            <dd className="mt-1 text-2xl font-bold text-slate-900">{totalSeats}</dd>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3">
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Sold-Out Events</dt>
            <dd className="mt-1 text-2xl font-bold text-slate-900">{soldOutCount}</dd>
          </div>
        </dl>
      </section>

      {statusMessage && <Alert variant="success">{statusMessage}</Alert>}
      {errorMessage && <Alert variant="error">{errorMessage}</Alert>}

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
      ) : (
        <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50/90 text-xs font-semibold uppercase tracking-wide text-slate-600">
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
              <tbody className="divide-y divide-slate-100 bg-white">
                {events.map((eventItem) => {
                  const { dateLabel, timeLabel } = formatUtcDateTime(eventItem.date_time);
                  const isSoldOut = eventItem.available_seats === 0;
                  return (
                    <tr key={eventItem.id} className="transition-colors hover:bg-slate-50/70">
                      <td className="px-5 py-4 align-middle">
                        <div className="font-semibold text-slate-900">{eventItem.name}</div>
                        <div className="mt-0.5 text-xs font-mono text-slate-500">{eventItem.event_code}</div>
                      </td>
                      <td className="px-5 py-4 align-middle">
                        <div className="text-slate-800">{eventItem.venue}</div>
                        <div className="mt-0.5 text-xs text-slate-500">{eventItem.category}</div>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 align-middle text-slate-700">
                        <div>{dateLabel}</div>
                        <div className="text-xs text-slate-500">{timeLabel}</div>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 align-middle font-semibold text-slate-900">
                        {formatTicketPrice(eventItem.ticket_price)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 align-middle">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900">{eventItem.available_seats}</span>
                          {isSoldOut ? (
                            <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                              Sold Out
                            </span>
                          ) : (
                            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                              Available
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 align-middle text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setStatusMessage('');
                              setAddSeatsTarget(eventItem);
                            }}
                            aria-label={`Add seats to ${eventItem.name}`}
                            className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                          >
                            Add seats
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(eventItem)}
                            aria-label={`Edit ${eventItem.name}`}
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setStatusMessage('');
                              setDeleteTarget(eventItem);
                            }}
                            aria-label={`Delete ${eventItem.name}`}
                            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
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
          onClose={() => setDeleteTarget(null)}
          onDeleted={handleEventDeleted}
          onUnauthorized={onUnauthorized}
        />
      )}

      {addSeatsTarget && (
        <AdminAddSeatsDialog
          event={addSeatsTarget}
          onClose={() => setAddSeatsTarget(null)}
          onSeatsAdded={handleSeatsAdded}
          onUnauthorized={onUnauthorized}
        />
      )}
    </div>
  );
}
