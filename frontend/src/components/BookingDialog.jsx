import { useEffect, useId, useRef, useState } from 'react';
import { bookEventTickets } from '../services/bookingsApi.js';
import { getStoredToken } from '../services/sessionStorage.js';
import { formatEstimatedTotal, validateTicketQuantity } from '../utils/bookingValidation.js';
import Alert from './ui/Alert.jsx';
import FormField, { inputClassName } from './ui/FormField.jsx';

export default function BookingDialog({ event, onClose, onBooked, onConflict, onUnauthorized }) {
  const titleId = useId();
  const quantityId = useId();
  const quantityErrorId = useId();

  const [quantityInput, setQuantityInput] = useState('1');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);

  useEffect(() => {
    const handleKeyDown = (keyEvent) => {
      if (keyEvent.key === 'Escape' && !submittingRef.current) {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const parsedNumeric = /^\d+$/.test(quantityInput.trim()) ? Number.parseInt(quantityInput.trim(), 10) : 1;
  const unitPriceFormatted = Number(event.ticket_price).toFixed(2);
  const estimatedTotal = formatEstimatedTotal(event.ticket_price, quantityInput);

  const adjustQuantity = (delta) => {
    const next = Math.min(event.available_seats, Math.max(1, parsedNumeric + delta));
    setQuantityInput(String(next));
    if (errorMessage) {
      setErrorMessage('');
    }
  };

  const handleSubmit = async (submitEvent) => {
    submitEvent.preventDefault();
    if (submittingRef.current) {
      return;
    }

    const { error, quantity } = validateTicketQuantity(quantityInput, event.available_seats);
    if (error) {
      setErrorMessage(error);
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const booking = await bookEventTickets(getStoredToken(), event.id, quantity);
      onBooked(booking, event);
    } catch (apiError) {
      if (apiError?.status === 401) {
        onUnauthorized?.();
        return;
      }
      if (apiError?.status === 409) {
        onConflict?.();
      }
      setErrorMessage(apiError?.message || 'Unable to complete booking. Please try again.');
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl sm:p-7"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
              {event.event_code}
            </span>
            <h3 id={titleId} className="mt-2 text-xl font-bold tracking-tight text-slate-900">
              {event.name}
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              {event.venue} · {event.available_seats} {event.available_seats === 1 ? 'seat' : 'seats'} available
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Dismiss"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50"
          >
            ✕
          </button>
        </div>

        {errorMessage && (
          <Alert variant="error" className="mt-4">
            <span id={quantityErrorId}>{errorMessage}</span>
          </Alert>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-5">
          <FormField label="Ticket quantity" htmlFor={quantityId}>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => adjustQuantity(-1)}
                disabled={isSubmitting || parsedNumeric <= 1}
                aria-label="Decrease count"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 bg-white text-base font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                -
              </button>
              <input
                id={quantityId}
                name="tickets"
                type="number"
                value={quantityInput}
                onChange={(e) => {
                  setQuantityInput(e.target.value);
                  if (errorMessage) {
                    setErrorMessage('');
                  }
                }}
                aria-invalid={errorMessage ? 'true' : undefined}
                aria-describedby={errorMessage ? quantityErrorId : undefined}
                className={`${inputClassName(Boolean(errorMessage))} text-center font-semibold`}
              />
              <button
                type="button"
                onClick={() => adjustQuantity(1)}
                disabled={isSubmitting || parsedNumeric >= event.available_seats}
                aria-label="Increase count"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 bg-white text-base font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                +
              </button>
            </div>
          </FormField>

          <div className="rounded-xl border border-slate-200/90 bg-slate-50 p-4">
            <div className="flex items-center justify-between text-sm text-slate-600">
              <span>Unit price</span>
              <span className="font-medium text-slate-900">{unitPriceFormatted}</span>
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
              <span>Estimated total</span>
              <span className="text-indigo-700">{estimatedTotal}</span>
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              Authoritative total price and seat allocation are confirmed by the server.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              aria-busy={isSubmitting}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? 'Booking...' : 'Confirm booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
