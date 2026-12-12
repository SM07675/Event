import { memo } from 'react';

function formatEventDate(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return { dateLabel: String(isoString), timeLabel: '' };
  }
  const dateLabel = new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date);
  const timeLabel = `${String(date.getUTCHours()).padStart(2, '0')}:${String(date.getUTCMinutes()).padStart(2, '0')} UTC`;
  return { dateLabel, timeLabel };
}

function formatTicketPrice(price) {
  const numeric = Number(price);
  if (Number.isNaN(numeric)) {
    return `$${price}`;
  }
  return `$${numeric.toFixed(2)}`;
}

function hasEventStarted(isoString) {
  const parsed = Date.parse(isoString);
  return !Number.isNaN(parsed) && parsed <= Date.now();
}

const EventCard = memo(function EventCard({ event, onBook }) {
  const isSoldOut = event.available_seats === 0;
  const isStarted = hasEventStarted(event.date_time);
  const isUnavailable = isSoldOut || isStarted;
  const { dateLabel, timeLabel } = formatEventDate(event.date_time);
  const seatUnit = event.available_seats === 1 ? 'seat' : 'seats';

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
            {event.category}
          </span>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-600">
            {event.event_code}
          </span>
        </div>

        <h3 className="mt-3 text-lg font-bold tracking-tight text-slate-900 group-hover:text-indigo-700">
          {event.name}
        </h3>

        <dl className="mt-4 space-y-2 text-sm text-slate-600">
          <div className="flex items-start justify-between gap-3">
            <dt className="font-medium text-slate-500">Venue</dt>
            <dd className="text-right font-medium text-slate-800">{event.venue}</dd>
          </div>
          <div className="flex items-start justify-between gap-3">
            <dt className="font-medium text-slate-500">Date</dt>
            <dd className="text-right text-slate-800">{dateLabel}</dd>
          </div>
          {timeLabel && (
            <div className="flex items-start justify-between gap-3">
              <dt className="font-medium text-slate-500">Time</dt>
              <dd className="text-right text-slate-800">{timeLabel}</dd>
            </div>
          )}
        </dl>
      </div>

      <div className="mt-5 space-y-4 border-t border-slate-100 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Ticket Price</p>
            <p className="text-lg font-bold text-slate-900">{formatTicketPrice(event.ticket_price)}</p>
          </div>

          <div className="text-right">
            {isSoldOut ? (
              <div className="flex flex-col items-end gap-1">
                <span className="inline-flex items-center rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                  Sold out
                </span>
                <span className="text-xs font-medium text-slate-500">0 seats available</span>
              </div>
            ) : isStarted ? (
              <div className="flex flex-col items-end gap-1">
                <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                  Started
                </span>
                <span className="text-xs font-medium text-slate-500">
                  {event.available_seats} {seatUnit} available
                </span>
              </div>
            ) : (
              <div className="flex flex-col items-end gap-1">
                <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                  Available
                </span>
                <span className="text-xs font-medium text-slate-600">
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
          className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none"
        >
          Book ticket
        </button>
      </div>
    </article>
  );
});

export default EventCard;
