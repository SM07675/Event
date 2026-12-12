import { memo } from 'react';
import { formatTicketPrice } from '../utils/bookingValidation.js';
import { formatUtcDateTime, isPastDateTime } from '../utils/dateFormatting.js';

const EventCard = memo(function EventCard({ event, onBook }) {
  const isSoldOut = event.available_seats === 0;
  const isStarted = isPastDateTime(event.date_time);
  const isUnavailable = isSoldOut || isStarted;
  const { dateLabel, timeLabel } = formatUtcDateTime(event.date_time);
  const seatUnit = event.available_seats === 1 ? 'seat' : 'seats';

  return (
    <article className="eh-glass-card group flex flex-col justify-between rounded-2xl border border-white/80 p-5 shadow-sm ring-1 ring-slate-200/75 transition duration-200 hover:-translate-y-0.5 hover:border-indigo-200/80 hover:shadow-lg hover:shadow-indigo-500/10">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
            {event.category}
          </span>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-700">
            {event.event_code}
          </span>
        </div>

        <h3 className="mt-3 text-lg font-bold tracking-tight text-slate-900 group-hover:text-indigo-700">
          {event.name}
        </h3>

        <dl className="mt-4 space-y-2 text-sm text-slate-600">
          <div className="flex items-start justify-between gap-3">
            <dt className="font-medium text-slate-600">Venue</dt>
            <dd className="text-right font-medium text-slate-800">{event.venue}</dd>
          </div>
          <div className="flex items-start justify-between gap-3">
            <dt className="font-medium text-slate-600">Date</dt>
            <dd className="text-right text-slate-800">{dateLabel}</dd>
          </div>
          {timeLabel && (
            <div className="flex items-start justify-between gap-3">
              <dt className="font-medium text-slate-600">Time</dt>
              <dd className="text-right text-slate-800">{timeLabel}</dd>
            </div>
          )}
        </dl>
      </div>

      <div className="mt-5 space-y-4 border-t border-slate-100 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Ticket Price</p>
            <p className="text-lg font-bold text-slate-900">{formatTicketPrice(event.ticket_price)}</p>
          </div>

          <div className="text-right">
            {isSoldOut ? (
              <div className="flex flex-col items-end gap-1">
                <span className="inline-flex items-center rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                  Sold out
                </span>
                <span className="text-xs font-medium text-slate-600">0 seats available</span>
              </div>
            ) : isStarted ? (
              <div className="flex flex-col items-end gap-1">
                <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                  Started
                </span>
                <span className="text-xs font-medium text-slate-600">
                  {event.available_seats} {seatUnit} available
                </span>
              </div>
            ) : (
              <div className="flex flex-col items-end gap-1">
                <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                  Available
                </span>
                <span className="text-xs font-medium text-slate-700">
                  {event.available_seats} {seatUnit} available
                </span>
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={isUnavailable}
          onClick={() => onBook?.(event)}
          className="min-h-11 w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-600 disabled:shadow-none"
        >
          Book ticket
        </button>
      </div>
    </article>
  );
});

export default EventCard;
