import { useId, useRef, useState } from 'react';
import { useDialogAction } from '../hooks/useDialogAction.js';
import { addEventSeats } from '../services/eventsApi.js';
import { getStoredToken } from '../services/sessionStorage.js';
import { validateAddSeatsQuantity } from '../utils/adminEventValidation.js';
import Alert from './ui/Alert.jsx';
import FormField, { inputClassName } from './ui/FormField.jsx';
import ModalDialog from './ui/ModalDialog.jsx';

export default function AdminAddSeatsDialog({ event, onClose, onSeatsAdded, onUnauthorized }) {
  const titleId = useId();
  const inputId = useId();
  const errorId = `${inputId}-error`;
  const seatsInputRef = useRef(null);

  const [rawSeats, setRawSeats] = useState('10');
  const { errorMessage, setErrorMessage, clearError, isSubmitting, runAction } = useDialogAction({
    defaultErrorMessage: 'Unable to add seats to this event. Please try again.',
    onUnauthorized,
  });

  const previewValidation = validateAddSeatsQuantity(rawSeats);
  const projectedTotal =
    previewValidation.seats !== null ? event.available_seats + previewValidation.seats : event.available_seats;

  const handleSubmit = async (submitEvent) => {
    submitEvent.preventDefault();

    const validation = validateAddSeatsQuantity(rawSeats);
    if (validation.error) {
      setErrorMessage(validation.error);
      return;
    }

    await runAction(async () => {
      const updated = await addEventSeats(getStoredToken(), event.id, validation.seats);
      await onSeatsAdded(updated, validation.seats);
    });
  };

  return (
    <ModalDialog titleId={titleId} isBusy={isSubmitting} initialFocusRef={seatsInputRef} onClose={onClose}>
      <div className="border-b border-slate-100 pb-4">
        <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
          {event.event_code}
        </span>
        <h3 id={titleId} className="mt-2 text-xl font-bold tracking-tight text-slate-900">
          Add seats for {event.name}
        </h3>
        <p className="mt-1 text-sm text-slate-600">
          Current available capacity:{' '}
          <span className="font-semibold text-slate-900">
            {event.available_seats === 0 ? 'Sold Out (0)' : `${event.available_seats} seats`}
          </span>
        </p>
      </div>

      {errorMessage && (
        <div id={errorId}>
          <Alert variant="error" className="mt-4">
            {errorMessage}
          </Alert>
        </div>
      )}

      <form noValidate onSubmit={handleSubmit} className="mt-5 space-y-4">
        <FormField
          label="Additional seats"
          htmlFor={inputId}
          hint={`New available total after update: ${projectedTotal}`}
        >
          <input
            ref={seatsInputRef}
            id={inputId}
            name="seats"
            type="number"
            min="1"
            step="1"
            value={rawSeats}
            onChange={(changeEvent) => {
              setRawSeats(changeEvent.target.value);
              if (errorMessage) {
                clearError();
              }
            }}
            aria-invalid={Boolean(errorMessage)}
            aria-describedby={errorMessage ? errorId : undefined}
            className={inputClassName(Boolean(errorMessage))}
          />
        </FormField>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            className="min-h-11 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Adding seats...' : 'Add seats'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
