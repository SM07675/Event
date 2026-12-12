import { memo } from 'react';
import { formatTicketPrice } from '../utils/bookingValidation.js';
import { formatUtcDateTime } from '../utils/dateFormatting.js';

function AdminEventTableRow({ eventItem, onAddSeats, onEdit, onDelete }) {
  const { dateLabel, timeLabel } = formatUtcDateTime(eventItem.date_time);
  const isSoldOut = eventItem.available_seats === 0;

  return (
    <tr className="transition-colors hover:bg-slate-50/70">
      <td className="px-5 py-4 align-middle">
        <div className="font-semibold text-slate-900">{eventItem.name}</div>
        <div className="mt-0.5 text-xs font-mono text-slate-500">{eventItem.event_code}</div>
      </td>
      <td className="px-5 py-4 align-middle">
        <div className="text-slate-800">{eventItem.venue}</div>
        <div className="mt-0.5 text-xs text-slate-500">{eventItem.category}</div>
      </td>
      <td className="whitespace-nowrap px-5 py-4 align-middle text-slate-700">
        <div>{dateLabel}</div>
        <div className="text-xs text-slate-500">{timeLabel}</div>
      </td>
      <td className="whitespace-nowrap px-5 py-4 align-middle font-semibold text-slate-900">
        {formatTicketPrice(eventItem.ticket_price)}
      </td>
      <td className="whitespace-nowrap px-5 py-4 align-middle">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-900">{eventItem.available_seats}</span>
          {isSoldOut ? (
            <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
              Sold Out
            </span>
          ) : (
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
              Available
            </span>
          )}
        </div>
      </td>
      <td className="whitespace-nowrap px-5 py-4 align-middle text-right">
        <div className="inline-flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => onAddSeats(eventItem)}
            aria-label={`Add seats to ${eventItem.name}`}
            className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            Add seats
          </button>
          <button
            type="button"
            onClick={() => onEdit(eventItem)}
            aria-label={`Edit ${eventItem.name}`}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() => onDelete(eventItem)}
            aria-label={`Delete ${eventItem.name}`}
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
          >
            Delete
          </button>
        </div>
      </td>
    </tr>
  );
}

export default memo(AdminEventTableRow);
