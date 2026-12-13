import { useId, useRef } from 'react';
import { useDialogAction } from '../hooks/useDialogAction.js';
import { deleteEvent } from '../services/eventsApi.js';
import { getStoredToken } from '../services/sessionStorage.js';
import Alert from './ui/Alert.jsx';
import ModalDialog from './ui/ModalDialog.jsx';

export default function AdminDeleteEventDialog({ event, onClose, onDeleted, onUnauthorized }) {
  const titleId = useId();
  const cancelButtonRef = useRef(null);

  const { errorMessage, isSubmitting, runAction } = useDialogAction({
    defaultErrorMessage: 'Unable to delete this event. Please try again.',
    onUnauthorized,
  });

  const handleConfirm = () =>
    runAction(async () => {
      await deleteEvent(getStoredToken(), event.id);
      await onDeleted(event);
    });

  return (
    <ModalDialog titleId={titleId} isBusy={isSubmitting} initialFocusRef={cancelButtonRef} onClose={onClose}>
      <div className="border-b border-sky-900/15 pb-4">
        <span className="inline-flex items-center rounded-full border border-rose-300 bg-rose-100/90 px-2.5 py-0.5 font-mono text-xs font-bold text-rose-900">
          {event.event_code}
        </span>
        <h3 id={titleId} className="mt-2 text-xl font-bold tracking-tight text-slate-900">
          Delete {event.name}?
        </h3>
        <p className="mt-1.5 text-sm text-slate-700">
          Deleting this event permanently removes it from the schedule at {event.venue}. Events with existing bookings
          cannot be removed.
        </p>
      </div>

      {errorMessage && (
        <Alert variant="error" className="mt-4">
          {errorMessage}
        </Alert>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
        <button
          ref={cancelButtonRef}
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          className="min-h-11 rounded-full border border-white/85 bg-white/75 px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-2xs transition hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleConfirm}
          disabled={isSubmitting}
          aria-busy={isSubmitting}
          className="min-h-11 rounded-full bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? 'Deleting...' : 'Delete event'}
        </button>
      </div>
    </ModalDialog>
  );
}
