import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchMyBookings } from '../services/bookingsApi.js';
import { getStoredToken } from '../services/sessionStorage.js';
import BookingCard from './BookingCard.jsx';
import CancelBookingDialog from './CancelBookingDialog.jsx';
import Alert from './ui/Alert.jsx';
import AppLink from './ui/AppLink.jsx';
import CardSkeletonGrid from './ui/CardSkeletonGrid.jsx';
import PageHeaderCard from './ui/PageHeaderCard.jsx';

export default function MyBookingsPage({ onNavigate, onUnauthorized }) {
  const [bookings, setBookings] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [confirmationMessage, setConfirmationMessage] = useState('');
  const [bookingToCancel, setBookingToCancel] = useState(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    setIsLoading(true);
    setErrorMessage('');

    fetchMyBookings(getStoredToken())
      .then((data) => {
        if (mountedRef.current) {
          setBookings(Array.isArray(data) ? data : []);
          setIsLoading(false);
        }
      })
      .catch((apiError) => {
        if (!mountedRef.current) {
          return;
        }
        if (apiError?.status === 401) {
          onUnauthorized?.();
          return;
        }
        setErrorMessage(apiError?.message || 'Unable to load your bookings.');
        setIsLoading(false);
      });

    return () => {
      mountedRef.current = false;
    };
  }, [onUnauthorized]);

  const handleCancelRequest = useCallback((booking) => {
    setConfirmationMessage('');
    setBookingToCancel(booking);
  }, []);

  const handleCloseDialog = useCallback(() => {
    setBookingToCancel(null);
  }, []);

  const handleCancelled = useCallback((updatedBooking) => {
    setBookings((prev) =>
      prev.map((item) =>
        item.id === updatedBooking.id
          ? {
              ...item,
              status: updatedBooking.status,
              tickets: updatedBooking.tickets,
              total_price: updatedBooking.total_price,
              booked_at: updatedBooking.booked_at,
            }
          : item,
      ),
    );
    const ticketUnit = updatedBooking.tickets === 1 ? 'seat' : 'seats';
    setConfirmationMessage(
      `Booking #${updatedBooking.id} has been cancelled and ${updatedBooking.tickets} ${ticketUnit} restored.`,
    );
    setBookingToCancel(null);
  }, []);

  return (
    <div className="space-y-6">
      <PageHeaderCard
        title="My Bookings"
        subtitle="You can cancel a booking until the event starts."
        action={
          <span className="inline-flex items-center gap-2 rounded-full border border-white/85 bg-white/70 px-3.5 py-1.5 text-xs font-bold text-sky-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_12px_rgba(14,116,144,0.1)]">
            <span className="h-2 w-2 rounded-full bg-sky-600" aria-hidden="true" />
            {bookings.length} {bookings.length === 1 ? 'booking' : 'bookings'}
          </span>
        }
      />

      {confirmationMessage && <Alert variant="success">{confirmationMessage}</Alert>}
      {errorMessage && <Alert variant="error">{errorMessage}</Alert>}

      {isLoading ? (
        <div className="space-y-4">
          <div
            role="status"
            className="liquid-panel rounded-2xl px-4 py-3 text-sm font-semibold text-sky-900"
          >
            Loading bookings...
          </div>
          <CardSkeletonGrid />
        </div>
      ) : bookings.length === 0 ? (
        <section className="liquid-panel rounded-3xl p-10 text-center">
          <h3 className="text-lg font-bold text-slate-900">You have no bookings yet.</h3>
          <p className="mt-1.5 text-sm text-slate-700">
            Browse upcoming events to reserve your first tickets.
          </p>
          <div className="mt-5">
            <AppLink
              href="/events"
              onNavigate={onNavigate}
              className="inline-flex rounded-full bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
            >
              Browse upcoming events
            </AppLink>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {bookings.map((booking) => (
            <BookingCard key={booking.id} booking={booking} onCancelRequest={handleCancelRequest} />
          ))}
        </div>
      )}

      {bookingToCancel && (
        <CancelBookingDialog
          booking={bookingToCancel}
          onClose={handleCloseDialog}
          onCancelled={handleCancelled}
          onUnauthorized={onUnauthorized}
        />
      )}
    </div>
  );
}
