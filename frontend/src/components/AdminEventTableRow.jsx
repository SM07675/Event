import { memo } from 'react';
import { formatTicketPrice } from '../utils/bookingValidation.js';
import { formatUtcDateTime } from '../utils/dateFormatting.js';

function AdminEventTableRow({ eventItem, onAddSeats, onEdit, onDelete }) {
  const { dateLabel, timeLabel } = formatUtcDateTime(eventItem.date_time);
  const isSoldOut = eventItem.available_seats === 0;

  return (
    <tr className="block space-y-2.5 p-4 transition-colors hover:bg-white/60 md:table-row md:space-y-0 md:p-0">
      <td className="flex items-start justify-between gap-3 py-1 md:table-cell md:px-5 md:py-4 md:align-middle">
        <span className="text-xs font-bold uppercase tracking-wide text-slate-600 md:hidden">Event</span>
        <div className="text-right md:text-left">
          <div className="font-bold text-slate-900">{eventItem.name}</div>
          <div className="mt-0.5 text-xs font-mono font-medium text-slate-600">{eventItem.event_code}</div>
        </div>
      </td>
      <td className="flex items-start justify-between gap-3 py-1 md:table-cell md:px-5 md:py-4 md:align-middle">
        <span className="text-xs font-bold uppercase tracking-wide text-slate-600 md:hidden">Location</span>
        <div className="text-right md:text-left">
          <div className="font-medium text-slate-800">{eventItem.venue}</div>
          <div className="mt-0.5 text-xs text-slate-600">{eventItem.category}</div>
        </div>
      </td>
      <td className="flex items-start justify-between gap-3 py-1 text-slate-800 md:table-cell md:whitespace-nowrap md:px-5 md:py-4 md:align-middle">
        <span className="text-xs font-bold uppercase tracking-wide text-slate-600 md:hidden">Schedule</span>
        <div className="text-right md:text-left">
          <div className="font-medium">{dateLabel}</div>
          <div className="text-xs text-slate-600">{timeLabel}</div>
        </div>
      </td>
      <td className="flex items-center justify-between gap-3 py-1 font-bold text-slate-900 md:table-cell md:whitespace-nowrap md:px-5 md:py-4 md:align-middle">
        <span className="text-xs font-bold uppercase tracking-wide text-slate-600 md:hidden">Price</span>
        <span>{formatTicketPrice(eventItem.ticket_price)}</span>
      </td>
      <td className="flex items-center justify-between gap-3 py-1 md:table-cell md:whitespace-nowrap md:px-5 md:py-4 md:align-middle">
        <span className="text-xs font-bold uppercase tracking-wide text-slate-600 md:hidden">Seats</span>
        <div className="flex items-center gap-2">
          <span className="font-bold text-slate-900">{eventItem.available_seats}</span>
          {isSoldOut ? (
            <span className="rounded-full border border-rose-300 bg-rose-100/90 px-2.5 py-0.5 text-xs font-bold text-rose-900">
              Sold Out
            </span>
          ) : (
            <span className="rounded-full border border-emerald-300 bg-emerald-100/90 px-2.5 py-0.5 text-xs font-bold text-emerald-900">
              Available
            </span>
          )}
        </div>
      </td>
      <td className="block pt-2 md:table-cell md:whitespace-nowrap md:px-5 md:py-4 md:align-middle md:text-right">
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => onAddSeats(eventItem)}
            aria-label={`Add seats to ${eventItem.name}`}
            className="min-h-10 rounded-full border border-emerald-300 bg-emerald-50/90 px-3.5 py-1.5 text-xs font-bold text-emerald-900 shadow-2xs transition hover:bg-emerald-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 md:min-h-9"
          >
            Add seats
          </button>
          <button
            type="button"
            onClick={() => onEdit(eventItem)}
            aria-label={`Edit ${eventItem.name}`}
            className="min-h-10 rounded-full border border-white/90 bg-white/75 px-3.5 py-1.5 text-xs font-bold text-slate-800 shadow-2xs transition hover:bg-white hover:text-sky-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 md:min-h-9"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() => onDelete(eventItem)}
            aria-label={`Delete ${eventItem.name}`}
            className="min-h-10 rounded-full border border-rose-300 bg-rose-50/90 px-3.5 py-1.5 text-xs font-bold text-rose-900 shadow-2xs transition hover:bg-rose-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 md:min-h-9"
          >
            Delete
          </button>
        </div>
      </td>
    </tr>
  );
}

export default memo(AdminEventTableRow);
