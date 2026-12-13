import EventPoster from './EventPoster.jsx';
import { memo } from 'react';
import { formatTicketPrice } from '../utils/bookingValidation.js';
import { formatUtcDateTime, getTicketDateParts, isPastDateTime } from '../utils/dateFormatting.js';

const BookingCard = memo(function BookingCard({ booking, onCancelRequest }) {
  const isCancelled = booking.status === 'cancelled';
  const hasStarted = isPastDateTime(booking.event.date_time);
  const { isValid, month, day, dateLabel: eventDate, timeLabel: eventTime } = getTicketDateParts(booking.event.date_time);
  const { dateLabel: bookedDate, timeLabel: bookedTime } = formatUtcDateTime(booking.booked_at);
  const ticketUnit = booking.tickets === 1 ? 'ticket' : 'tickets';

  return (
    <article className="ticket-card glass-rim group min-w-0">
      <div>
        <EventPoster event={booking.event}>
          <div className="absolute inset-x-4 top-3.5 z-10 flex items-start justify-between gap-2">
            {isValid ? (
              <div
                aria-hidden="true"
                className="flex min-w-13 flex-col items-center rounded-2xl border border-white/80 bg-white/85 px-2.5 py-1.5 text-center shadow-lg backdrop-blur-xl"
              >
                <span className="text-[10px] font-bold uppercase tracking-widest text-sky-800">{month}</span>
                <span className="text-lg font-extrabold leading-tight text-slate-900 tabular-nums">{day}</span>
              </div>
            ) : (
              <span />
            )}

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold shadow-lg backdrop-blur-xl ${
                isCancelled
                  ? 'border-slate-300 bg-white/85 text-slate-700'
                  : 'border-emerald-300 bg-emerald-50/95 text-emerald-900'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${isCancelled ? 'bg-slate-500' : 'bg-emerald-600'}`}
                aria-hidden="true"
              />
              {isCancelled ? 'Cancelled' : 'Confirmed'}
            </span>
          </div>
        </EventPoster>

        <div className="px-5 pb-4 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center rounded-full border border-sky-300 bg-sky-100/90 px-2.5 py-0.5 font-mono text-xs font-bold text-sky-900">
              <svg className="mr-1.5 inline" aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                <path d="M2 5h20v5a2 2 0 0 0 0 4v5H2v-5a2 2 0 0 0 0-4z M15 6v2m0 3v2m0 3v2" />
              </svg>
              Booking #{booking.id}
            </span>
            <span className="text-[11px] font-bold uppercase tracking-widest text-slate-600">
              {isCancelled ? 'Void Pass' : 'Admit Pass'}
            </span>
          </div>

          <h3 className="mt-3 text-xl font-bold tracking-tight text-slate-900">{booking.event.name}</h3>

          <dl className="mt-3.5 space-y-2 text-sm text-slate-700">
            <div className="flex items-start justify-between gap-3">
              <dt className="font-semibold text-slate-600">Venue</dt>
              <dd className="text-right font-semibold text-slate-900">{booking.event.venue}</dd>
            </div>
            <div className="flex items-start justify-between gap-3">
              <dt className="font-semibold text-slate-600">Event Date</dt>
              <dd className="text-right font-medium text-slate-800">
                {eventDate}
                {eventTime ? ` · ${eventTime}` : ''}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-3">
              <dt className="font-semibold text-slate-600">Tickets</dt>
              <dd className="text-right font-bold text-sky-800">
                {booking.tickets} {ticketUnit}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-3">
              <dt className="font-semibold text-slate-600">Booked On</dt>
              <dd className="text-right font-medium text-slate-700">
                {bookedDate}
                {bookedTime ? ` · ${bookedTime}` : ''}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="ticket-perforation ticket-stub-panel space-y-4 px-5 pb-5 pt-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Original Total</p>
            <p className="mt-0.5 text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums">
              {formatTicketPrice(booking.total_price)}
            </p>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            {!isCancelled && hasStarted ? (
              <span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-100/90 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                Event started
              </span>
            ) : (
              <div className="ticket-barcode text-slate-800" aria-hidden="true">
                <span className="w-[3px]" />
                <span className="w-[1px]" />
                <span className="w-[2px]" />
                <span className="w-[4px]" />
                <span className="w-[1px]" />
                <span className="w-[2px]" />
                <span className="w-[3px]" />
                <span className="w-[1px]" />
                <span className="w-[2px]" />
              </div>
            )}
          </div>
        </div>

        {!isCancelled && (
          <button
            type="button"
            disabled={hasStarted}
            onClick={() => onCancelRequest?.(booking)}
            className="min-h-11 w-full rounded-full border border-rose-300 bg-rose-50/90 px-4 py-2.5 text-sm font-semibold text-rose-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition hover:border-rose-400 hover:bg-rose-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-200/80 disabled:text-slate-600"
          >
            Cancel booking
          </button>
        )}
      </div>
    </article>
  );
});

export default BookingCard;
