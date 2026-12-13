import { formatUtcDateTime } from '../utils/dateFormatting.js';
import { useCallback, useId, useRef, useState } from 'react';
import { useDialogAction } from '../hooks/useDialogAction.js';
import { bookEventTickets } from '../services/bookingsApi.js';
import { getStoredToken } from '../services/sessionStorage.js';
import { formatEstimatedTotal, formatTicketPrice, validateTicketQuantity } from '../utils/bookingValidation.js';
import Alert from './ui/Alert.jsx';
import ModalDialog from './ui/ModalDialog.jsx';
import QuantitySelector from './ui/QuantitySelector.jsx';

export default function BookingDialog({ event, onClose, onBooked, onConflict, onUnauthorized }) {
  const { dateLabel, timeLabel } = formatUtcDateTime(event.date_time);
  const titleId = useId();
  const quantityId = useId();
  const quantityErrorId = useId();

  const [quantityInput, setQuantityInput] = useState('1');
  const quantityInputRef = useRef(null);

  const handleApiError = useCallback(
    (apiError) => {
      if (apiError?.status === 409) {
        onConflict?.();
      }
    },
    [onConflict],
  );

  const { errorMessage, setErrorMessage, clearError, isSubmitting, runAction } = useDialogAction({
    defaultErrorMessage: 'Unable to complete booking. Please try again.',
    onUnauthorized,
    onError: handleApiError,
  });

  const parsedNumeric = /^\d+$/.test(quantityInput.trim()) ? Number.parseInt(quantityInput.trim(), 10) : 0;
  const unitPriceFormatted = formatTicketPrice(event.ticket_price, { includeSymbol: false });
  const estimatedTotal = formatEstimatedTotal(event.ticket_price, quantityInput);

  const handleQuantityChange = (nextValue) => {
    setQuantityInput(nextValue);
    if (errorMessage) {
      clearError();
    }
  };

  const adjustQuantity = (delta) => {
    const maxAllowed = Math.max(1, event.available_seats);
    const next = Math.min(maxAllowed, Math.max(1, parsedNumeric + delta));
    handleQuantityChange(String(next));
  };

  const handleSubmit = async (submitEvent) => {
    submitEvent.preventDefault();

    const { error, quantity } = validateTicketQuantity(quantityInput, event.available_seats);
    if (error) {
      setErrorMessage(error);
      return;
    }

    await runAction(async () => {
      const booking = await bookEventTickets(getStoredToken(), event.id, quantity);
      onBooked(booking, event);
    });
  };

  return (
    <ModalDialog titleId={titleId} isBusy={isSubmitting} initialFocusRef={quantityInputRef} onClose={onClose}>
      <div className="ticket-head flex items-start justify-between gap-4 pb-4">
        <div>
          <span className="inline-flex items-center rounded-full border border-sky-300 bg-sky-100/90 px-2.5 py-0.5 font-mono text-xs font-bold text-sky-900">
            {event.event_code}
          </span>
          <h3 id={titleId} className="mt-2 text-xl font-bold tracking-tight text-slate-900">
            {event.name}
          </h3>
          <p className="mt-1 text-sm text-slate-700">
            {dateLabel} {timeLabel} <br />
            {event.venue} · {event.available_seats} {event.available_seats === 1 ? 'seat' : 'seats'} available
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          aria-label="Dismiss"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/85 bg-white/75 text-slate-700 shadow-2xs transition hover:bg-white hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 disabled:opacity-50"
        >
          ✕
        </button>
      </div>

      {errorMessage && (
        <Alert variant="error" className="mt-4">
          <span id={quantityErrorId}>{errorMessage}</span>
        </Alert>
      )}

      <form onSubmit={handleSubmit} noValidate className="ticket-form mt-5 space-y-5">
        <QuantitySelector
          id={quantityId}
          label="Ticket quantity"
          value={quantityInput}
          numericValue={parsedNumeric}
          max={event.available_seats}
          disabled={isSubmitting}
          hasError={Boolean(errorMessage)}
          errorId={quantityErrorId}
          inputRef={quantityInputRef}
          onChange={handleQuantityChange}
          onAdjust={adjustQuantity}
        />

        <div className="ticket-total p-4">
          <div className="flex items-center justify-between text-sm text-slate-700">
            <span>Unit price (₹)</span>
            <span className="font-bold text-slate-900">{unitPriceFormatted}</span>
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-sky-900/15 pt-2 text-base font-bold text-slate-900">
            <span>Estimated total</span>
            <strong aria-live="polite">{estimatedTotal}</strong>
          </div>
          <p className="mt-1.5 text-xs text-slate-600">
            We’ll check the price and available seats when you confirm.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="min-h-11 rounded-full border border-white/85 bg-white/75 px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-2xs transition hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            className="min-h-11 rounded-full bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Booking...' : 'Confirm booking'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
