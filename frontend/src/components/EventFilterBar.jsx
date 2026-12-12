import { memo, useId, useState } from 'react';
import FormField, { inputClassName } from './ui/FormField.jsx';

const EventFilterBar = memo(function EventFilterBar({
  filters,
  isSearching,
  onFilterChange,
  onSubmit,
  onClear,
}) {
  const baseId = useId();
  const [expanded, setExpanded] = useState(false);
  const activeCount = Object.values(filters).filter(Boolean).length;

  return (
    <form onSubmit={onSubmit} noValidate aria-label="Search and filter events" className="filters mt-5">
      <button
        type="button"
        aria-controls={`${baseId}-fields`}
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
        className="flex min-h-11 w-full items-center justify-between font-semibold text-indigo-700 sm:hidden"
      >
        Event filters {activeCount > 0 && `(${activeCount})`}
        <span aria-hidden="true" className="text-xl">{expanded ? '\u2212' : '+'}</span>
      </button>
      <div id={`${baseId}-fields`} className={`space-y-4 ${expanded ? 'pt-3 sm:pt-0' : 'hidden sm:block'}`}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <FormField label="Event name" htmlFor={`${baseId}-name`}>
            <input
              id={`${baseId}-name`}
              name="name"
              type="text"
              value={filters.name}
              onChange={(e) => onFilterChange('name', e.target.value)}
              placeholder="Search by event name"
              className={inputClassName(false)}
            />
          </FormField>

          <FormField label="Venue" htmlFor={`${baseId}-venue`}>
            <input
              id={`${baseId}-venue`}
              name="venue"
              type="text"
              value={filters.venue}
              onChange={(e) => onFilterChange('venue', e.target.value)}
              placeholder="e.g. City Arena"
              className={inputClassName(false)}
            />
          </FormField>

          <FormField label="Category" htmlFor={`${baseId}-category`}>
            <input
              id={`${baseId}-category`}
              name="category"
              type="text"
              value={filters.category}
              onChange={(e) => onFilterChange('category', e.target.value)}
              placeholder="e.g. Music, Technology"
              className={inputClassName(false)}
            />
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Min price" htmlFor={`${baseId}-min-price`}>
              <input
                id={`${baseId}-min-price`}
                name="min_price"
                type="number"
                min="0"
                step="0.01"
                value={filters.minPrice}
                onChange={(e) => onFilterChange('minPrice', e.target.value)}
                placeholder="0.00"
                className={inputClassName(false)}
              />
            </FormField>

            <FormField label="Max price" htmlFor={`${baseId}-max-price`}>
              <input
                id={`${baseId}-max-price`}
                name="max_price"
                type="number"
                min="0"
                step="0.01"
                value={filters.maxPrice}
                onChange={(e) => onFilterChange('maxPrice', e.target.value)}
                placeholder="500.00"
                className={inputClassName(false)}
              />
            </FormField>
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="grid w-full grid-cols-1 gap-4 sm:w-auto sm:grid-cols-2">
            <FormField label="Start date" htmlFor={`${baseId}-start-date`}>
              <input
                id={`${baseId}-start-date`}
                name="start_date"
                type="date"
                value={filters.startDate}
                onChange={(e) => onFilterChange('startDate', e.target.value)}
                className={inputClassName(false)}
              />
            </FormField>

            <FormField label="End date" htmlFor={`${baseId}-end-date`}>
              <input
                id={`${baseId}-end-date`}
                name="end_date"
                type="date"
                value={filters.endDate}
                onChange={(e) => onFilterChange('endDate', e.target.value)}
                className={inputClassName(false)}
              />
            </FormField>
          </div>

          <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
            <button
              type="button"
              onClick={onClear}
              className="min-h-11 flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 sm:flex-none"
            >
              Clear filters
            </button>
            <button
              type="submit"
              aria-busy={isSearching}
              className="min-h-11 flex-1 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 sm:flex-none"
            >
              Apply filters
            </button>
          </div>
        </div>
      </div>
    </form>
  );
});

export default EventFilterBar;
