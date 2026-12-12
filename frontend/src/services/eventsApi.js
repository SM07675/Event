import { apiRequest } from '../config/api.js';

const inFlightEventLoads = new Map();
const TEXT_FILTER_KEYS = ['name', 'venue', 'category'];

export function fetchUpcomingEvents(token) {
  const existing = inFlightEventLoads.get(token);
  if (existing) {
    return existing;
  }

  const request = apiRequest('/api/events', {
    method: 'GET',
    token,
  }).finally(() => {
    inFlightEventLoads.delete(token);
  });

  inFlightEventLoads.set(token, request);
  return request;
}

export function buildSearchQuery(filters) {
  const params = new URLSearchParams();

  for (const key of TEXT_FILTER_KEYS) {
    const trimmed = filters[key]?.trim();
    if (trimmed) {
      params.set(key, trimmed);
    }
  }

  if (filters.startDate) {
    params.set('start_date', `${filters.startDate}T00:00:00Z`);
  }
  if (filters.endDate) {
    params.set('end_date', `${filters.endDate}T23:59:59Z`);
  }

  for (const [field, paramName] of [
    ['minPrice', 'min_price'],
    ['maxPrice', 'max_price'],
  ]) {
    if (filters[field] !== '' && filters[field] !== undefined) {
      params.set(paramName, String(filters[field]).trim());
    }
  }

  return params.toString();
}

export function searchEvents(token, filters, { signal } = {}) {
  const query = buildSearchQuery(filters);
  const path = query ? `/api/events/search?${query}` : '/api/events/search';
  return apiRequest(path, {
    method: 'GET',
    token,
    signal,
  });
}
