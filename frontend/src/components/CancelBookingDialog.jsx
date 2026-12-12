import { useEffect, useId, useRef, useState } from 'react';
import { cancelBooking } from '../services/bookingsApi.js';
import { getStoredToken } from '../services/sessionStorage.js';
import { formatTicketPrice } from '../utils/bookingValidation.js';
import Alert from './ui/Alert.jsx';

export default function CancelBookingDialog({ booking, onClose, onCancelled, onUnauthorized }) {
  const titleId = useId();
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const keepButtonRef = useRef(null);

  useEffect(() => {
    const previousFocus = document.activeElement;
    keepButtonRef.current?.focus();

    const handleKeyDown = (keyEvent) => {
      if (keyEvent.key === 'Escape' && !submittingRef.current) {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (previousFocus && typeof previousFocus.focus === 'function' && previousFocus.isConnected) {
        previousFocus.focus();
      }
    };
  }, [onClose]);

  const handleBackdropClick = (clickEvent) => {
    if (clickEvent.target === clickEvent.currentTarget && !submittingRef.current) {
      onClose();
    }
  };

  const handleConfirm = async () => {
    if (submittingRef.current) {
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const updated = await cancelBooking(getStoredToken(), booking.id);
      onCancelled(updated);
    } catch (apiError) {
      if (apiError?.status === 401) {
        onUnauthorized?.();
        return;
      }
      setErrorMessage(apiError?.message || 'Unable to cancel this booking. Please try again.');
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const ticketUnit = booking.tickets === 1 ? 'ticket' : 'tickets';

  return (
    <div
      onClick={handleBackdropClick}
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl sm:p-7"
      >
        <div className="border-b border-slate-100 pb-4">
          <span className="inline-flex items-center rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
            Booking #{booking.id}
          </span>
          <h3 id={titleId} className="mt-2 text-xl font-bold tracking-tight text-slate-900">
            Cancel booking for {booking.event.name}?
          </h3>
          <p className="mt-1.5 text-sm text-slate-600">
            Cancelling will release your {booking.tickets} {ticketUnit} ({formatTicketPrice(booking.total_price)}) back
            to available event seats. This action cannot be undone.
          </p>
        </div>

        {errorMessage && (
          <Alert variant="error" className="mt-4">
            {errorMessage}
          </Alert>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
          <button
            ref={keepButtonRef}
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50"
          >
            Keep booking
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            className="rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Cancelling...' : 'Confirm cancellation'}
          </button>
        </div>
      </div>
    </div>
  );
}
