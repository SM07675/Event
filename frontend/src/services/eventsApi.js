import { apiRequest } from '../config/api.js';

const inFlightEventLoads = new Map();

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

  if (filters.name?.trim()) {
    params.set('name', filters.name.trim());
  }
  if (filters.venue?.trim()) {
    params.set('venue', filters.venue.trim());
  }
  if (filters.category?.trim()) {
    params.set('category', filters.category.trim());
  }
  if (filters.startDate) {
    params.set('start_date', `${filters.startDate}T00:00:00Z`);
  }
  if (filters.endDate) {
    params.set('end_date', `${filters.endDate}T23:59:59Z`);
  }
  if (filters.minPrice !== '' && filters.minPrice !== undefined) {
    params.set('min_price', String(filters.minPrice).trim());
  }
  if (filters.maxPrice !== '' && filters.maxPrice !== undefined) {
    params.set('max_price', String(filters.maxPrice).trim());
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
