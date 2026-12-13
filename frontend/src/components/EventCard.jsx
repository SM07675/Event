import EventPoster from './EventPoster.jsx';
import { memo } from 'react';
import { formatTicketPrice } from '../utils/bookingValidation.js';
import { getTicketDateParts, isPastDateTime } from '../utils/dateFormatting.js';

const CATEGORY_THEMES = {
  music: {
    pill: 'border-indigo-300 bg-indigo-100/90 text-indigo-900',
    glow: 'from-sky-300/25 via-indigo-200/10 to-transparent',
  },
  comedy: {
    pill: 'border-amber-300 bg-amber-100/90 text-amber-900',
    glow: 'from-amber-200/25 via-sky-200/10 to-transparent',
  },
  technology: {
    pill: 'border-sky-300 bg-sky-100/90 text-sky-900',
    glow: 'from-sky-300/30 via-cyan-200/15 to-transparent',
  },
  festivals: {
    pill: 'border-teal-300 bg-teal-100/90 text-teal-900',
    glow: 'from-teal-200/25 via-sky-200/10 to-transparent',
  },
};

function getCategoryTheme(category) {
  const key = String(category ?? '').trim().toLowerCase();
  for (const [token, theme] of Object.entries(CATEGORY_THEMES)) {
    if (key.includes(token)) return theme;
  }
  return {
    pill: 'border-sky-300 bg-sky-100/90 text-sky-900',
    glow: 'from-sky-300/25 via-cyan-200/10 to-transparent',
  };
}

const EventCard = memo(function EventCard({ event, onBook }) {
  const isSoldOut = event.available_seats === 0;
  const isStarted = isPastDateTime(event.date_time);
  const isUnavailable = isSoldOut || isStarted;
  const { isValid, month, day, dateLabel, timeLabel } = getTicketDateParts(event.date_time);
  const seatUnit = event.available_seats === 1 ? 'seat' : 'seats';
  const theme = getCategoryTheme(event.category);

  return (
    <article className="ticket-card glass-rim group min-w-0">
      <div className={`pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b ${theme.glow}`} aria-hidden="true" />

      <div>
        <EventPoster event={event}>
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

            <span className="rounded-full border border-white/80 bg-white/85 px-2.5 py-1 font-mono text-[11px] font-bold tracking-wide text-slate-900 shadow-lg backdrop-blur-xl">
              {event.event_code}
            </span>
          </div>
        </EventPoster>

        <div className="relative px-5 pb-4 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${theme.pill}`}>
              {event.category}
            </span>
            {isSoldOut ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-300 bg-rose-100/90 px-2.5 py-0.5 text-xs font-bold text-rose-900">
                <span className="h-1.5 w-1.5 rounded-full bg-rose-600" aria-hidden="true" />
                Sold out
              </span>
            ) : isStarted ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-100/90 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-600" aria-hidden="true" />
                Started
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-100/90 px-2.5 py-0.5 text-xs font-bold text-emerald-900">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" aria-hidden="true" />
                Available
              </span>
            )}
          </div>

          <h3 className="mt-3 text-xl font-bold tracking-tight text-slate-900 transition-colors group-hover:text-sky-800">
            {event.name}
          </h3>

          <dl className="mt-3.5 space-y-2 text-sm text-slate-700">
            <div className="flex items-start justify-between gap-3">
              <dt className="font-semibold text-slate-600">Venue</dt>
              <dd className="text-right font-semibold text-slate-900">{event.venue}</dd>
            </div>
            <div className="flex items-start justify-between gap-3">
              <dt className="font-semibold text-slate-600">Date</dt>
              <dd className="text-right font-medium text-slate-800">{dateLabel}</dd>
            </div>
            {timeLabel && (
              <div className="flex items-start justify-between gap-3">
                <dt className="font-semibold text-slate-600">Time</dt>
                <dd className="text-right font-medium text-slate-800">{timeLabel}</dd>
              </div>
            )}
          </dl>
        </div>
      </div>

      <div className="ticket-perforation ticket-stub-panel space-y-4 px-5 pb-5 pt-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Ticket Price</p>
            <p className="mt-0.5 text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums">
              {formatTicketPrice(event.ticket_price)}
            </p>
          </div>

          <div className="flex flex-col items-end gap-1.5">
            <div className="ticket-barcode text-slate-800" aria-hidden="true">
              <span className="w-[2px]" />
              <span className="w-[1px]" />
              <span className="w-[3px]" />
              <span className="w-[1px]" />
              <span className="w-[2px]" />
              <span className="w-[4px]" />
              <span className="w-[1px]" />
              <span className="w-[2px]" />
              <span className="w-[3px]" />
            </div>
            <span className="text-xs font-semibold text-slate-700">
              {isSoldOut ? '0 seats available' : `${event.available_seats} ${seatUnit} available`}
            </span>
          </div>
        </div>

        <button
          type="button"
          disabled={isUnavailable}
          onClick={() => onBook?.(event)}
          className="ticket-action min-h-11 w-full rounded-full bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:border disabled:border-slate-300 disabled:bg-slate-200/80 disabled:text-slate-600 disabled:shadow-none"
        >
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path d="M2 5h20v5a2 2 0 0 0 0 4v5H2v-5a2 2 0 0 0 0-4z M15 6v2m0 3v2m0 3v2" />
          </svg>
          Book ticket
        </button>
      </div>
    </article>
  );
});

export default EventCard;
