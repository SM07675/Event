import { memo, useId, useState } from 'react';
import FormField, { inputClassName } from './ui/FormField.jsx';

const QUICK_CATEGORIES = ['Music', 'Comedy', 'Technology', 'Festivals'];

const EventFilterBar = memo(function EventFilterBar({
  filters,
  isSearching,
  onFilterChange,
  onQuickCategory,
  onSubmit,
  onClear,
}) {
  const baseId = useId();
  const [expanded, setExpanded] = useState(false);
  const activeCount = Object.values(filters).filter(Boolean).length;

  return (
    <form onSubmit={onSubmit} noValidate aria-label="Search and filter events" className="filters liquid glass-rim mt-5">
      <button
        type="button"
        aria-controls={`${baseId}-fields`}
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
        className="flex min-h-11 w-full items-center justify-between font-semibold text-sky-900 sm:hidden"
      >
        <span className="inline-flex items-center gap-2">
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3 6h18M6 12h12m-9 6h6" strokeLinecap="round" />
          </svg>
          Event filters {activeCount > 0 && `(${activeCount})`}
        </span>
        <span aria-hidden="true" className="text-xl leading-none">{expanded ? '\u2212' : '+'}</span>
      </button>

      <div id={`${baseId}-fields`} className={`space-y-4 ${expanded ? 'pt-3 sm:pt-0' : 'hidden sm:block'}`}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <FormField label="Event name" htmlFor={`${baseId}-name`}>
            <div className="relative">
              <input
                id={`${baseId}-name`}
                name="name"
                type="text"
                value={filters.name}
                onChange={(e) => onFilterChange('name', e.target.value)}
                placeholder="Search by event name"
                className={inputClassName(false, filters.name ? 'pr-9' : '')}
              />
              {filters.name && (
                <button
                  type="button"
                  onClick={() => onFilterChange('name', '')}
                  aria-label="Clear event name"
                  className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-slate-600 transition hover:bg-sky-100 hover:text-slate-900"
                >
                  ×
                </button>
              )}
            </div>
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
            <FormField label="Min price (₹)" htmlFor={`${baseId}-min-price`}>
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

            <FormField label="Max price (₹)" htmlFor={`${baseId}-max-price`}>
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

        <div className="flex flex-wrap items-end justify-between gap-4 border-t border-sky-900/10 pt-4">
          <div className="grid w-full grid-cols-1 gap-4 sm:w-auto sm:grid-cols-2">
            <FormField label="Start date (UTC)" htmlFor={`${baseId}-start-date`}>
              <input
                id={`${baseId}-start-date`}
                name="start_date"
                type="date"
                value={filters.startDate}
                onChange={(e) => onFilterChange('startDate', e.target.value)}
                className={inputClassName(false)}
              />
            </FormField>

            <FormField label="End date (UTC)" htmlFor={`${baseId}-end-date`}>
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

          <div className="flex flex-wrap items-center gap-2">
            {QUICK_CATEGORIES.map((category) => {
              const isSelected = filters.category.trim().toLowerCase() === category.toLowerCase();
              return (
                <button
                  key={category}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onQuickCategory?.(isSelected ? '' : category)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${
                    isSelected
                      ? 'border-sky-700 bg-sky-700 text-white shadow-[0_4px_14px_rgba(3,105,161,0.28)]'
                      : 'border-white/85 bg-white/65 text-slate-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] hover:bg-white/95 hover:text-sky-900'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>

          <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
            <button
              type="button"
              onClick={onClear}
              className="min-h-11 flex-1 rounded-full border border-white/85 bg-white/70 px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_12px_rgba(14,116,144,0.08)] transition hover:border-white hover:bg-white/95 hover:text-sky-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 sm:flex-none"
            >
              Clear filters
            </button>
            <button
              type="submit"
              aria-busy={isSearching}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2 sm:flex-none"
            >
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" strokeLinecap="round" />
              </svg>
              <span>Apply filters</span>
            </button>
          </div>
        </div>
      </div>
    </form>
  );
});

export default EventFilterBar;
