export const INITIAL_EVENT_FILTERS = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

export function validateEventFilters(filters) {
  if (filters.startDate && filters.endDate && filters.startDate > filters.endDate) {
    return 'Start date must not be after end date.';
  }

  const hasMin = filters.minPrice !== '' && filters.minPrice !== undefined;
  const hasMax = filters.maxPrice !== '' && filters.maxPrice !== undefined;
  const minVal = hasMin ? Number(filters.minPrice) : null;
  const maxVal = hasMax ? Number(filters.maxPrice) : null;

  if (hasMin && (Number.isNaN(minVal) || minVal < 0)) {
    return 'Minimum price must be a non-negative number (0 or greater).';
  }

  if (hasMax && (Number.isNaN(maxVal) || maxVal < 0)) {
    return 'Maximum price must be a non-negative number (0 or greater).';
  }

  if (hasMin && hasMax && minVal > maxVal) {
    return 'Minimum price must not exceed maximum price.';
  }

  return '';
}
