import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchMyBookings } from '../services/bookingsApi.js';
import { getStoredToken } from '../services/sessionStorage.js';
import BookingCard from './BookingCard.jsx';
import CancelBookingDialog from './CancelBookingDialog.jsx';
import Alert from './ui/Alert.jsx';
import AppLink from './ui/AppLink.jsx';
import CardSkeletonGrid from './ui/CardSkeletonGrid.jsx';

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
      <section className="eh-glass-panel rounded-3xl border border-white/80 p-6 shadow-sm ring-1 ring-slate-200/75 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">My Bookings</h2>
            <p className="mt-1 text-sm text-slate-600">
              Review your confirmed and cancelled reservations or cancel eligible upcoming tickets.
            </p>
          </div>
          <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            {bookings.length} {bookings.length === 1 ? 'booking' : 'bookings'}
          </span>
        </div>
      </section>

      {confirmationMessage && <Alert variant="success">{confirmationMessage}</Alert>}
      {errorMessage && <Alert variant="error">{errorMessage}</Alert>}

      {isLoading ? (
        <div className="space-y-4">
          <div
            role="status"
            className="rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-3 text-sm font-medium text-indigo-800"
          >
            Loading bookings...
          </div>
          <CardSkeletonGrid />
        </div>
      ) : bookings.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center shadow-sm">
          <h3 className="text-lg font-semibold text-slate-900">You have no bookings yet.</h3>
          <p className="mt-1.5 text-sm text-slate-600">
            Browse upcoming events to reserve your first tickets.
          </p>
          <div className="mt-5">
            <AppLink
              href="/events"
              onNavigate={onNavigate}
              className="inline-flex rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              Browse upcoming events
            </AppLink>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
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
