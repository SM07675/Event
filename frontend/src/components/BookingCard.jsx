import { memo } from 'react';
import { formatTicketPrice } from '../utils/bookingValidation.js';
import { formatUtcDateTime, isPastDateTime } from '../utils/dateFormatting.js';

const BookingCard = memo(function BookingCard({ booking, onCancelRequest }) {
  const isCancelled = booking.status === 'cancelled';
  const hasStarted = isPastDateTime(booking.event.date_time);
  const { dateLabel: eventDate, timeLabel: eventTime } = formatUtcDateTime(booking.event.date_time);
  const { dateLabel: bookedDate, timeLabel: bookedTime } = formatUtcDateTime(booking.booked_at);
  const ticketUnit = booking.tickets === 1 ? 'ticket' : 'tickets';

  return (
    <article className="eh-glass-card flex flex-col justify-between rounded-2xl border border-white/80 p-5 shadow-sm ring-1 ring-slate-200/75 transition duration-200 hover:-translate-y-0.5 hover:border-indigo-200/80 hover:shadow-lg hover:shadow-indigo-500/10">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-md bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-700">
            Booking #{booking.id}
          </span>
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              isCancelled ? 'bg-slate-100 text-slate-700' : 'bg-emerald-50 text-emerald-800'
            }`}
          >
            {isCancelled ? 'Cancelled' : 'Confirmed'}
          </span>
        </div>

        <h3 className="mt-3 text-lg font-bold tracking-tight text-slate-900">{booking.event.name}</h3>

        <dl className="mt-4 space-y-2 text-sm text-slate-600">
          <div className="flex items-start justify-between gap-3">
            <dt className="font-medium text-slate-600">Venue</dt>
            <dd className="text-right font-medium text-slate-800">{booking.event.venue}</dd>
          </div>
          <div className="flex items-start justify-between gap-3">
            <dt className="font-medium text-slate-600">Event Date</dt>
            <dd className="text-right text-slate-800">
              {eventDate}
              {eventTime ? ` · ${eventTime}` : ''}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-3">
            <dt className="font-medium text-slate-600">Tickets</dt>
            <dd className="text-right font-medium text-slate-800">
              {booking.tickets} {ticketUnit}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-3">
            <dt className="font-medium text-slate-600">Booked On</dt>
            <dd className="text-right text-slate-700">
              {bookedDate}
              {bookedTime ? ` · ${bookedTime}` : ''}
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-5 space-y-4 border-t border-slate-100 pt-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Original Total</p>
            <p className="text-lg font-bold text-slate-900">{formatTicketPrice(booking.total_price)}</p>
          </div>
          {!isCancelled && hasStarted && (
            <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
              Event started
            </span>
          )}
        </div>

        {!isCancelled && (
          <button
            type="button"
            disabled={hasStarted}
            onClick={() => onCancelRequest?.(booking)}
            className="min-h-11 w-full rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-800 transition hover:bg-rose-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-600"
          >
            Cancel booking
          </button>
        )}
      </div>
    </article>
  );
});

export default BookingCard;
