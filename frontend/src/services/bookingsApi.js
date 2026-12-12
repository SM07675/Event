import { apiRequest } from '../config/api.js';

const inFlightHistoryLoads = new Map();

export function bookEventTickets(token, eventId, tickets) {
  return apiRequest(`/api/events/${eventId}/book`, {
    method: 'POST',
    token,
    body: { tickets },
  });
}

export function fetchMyBookings(token) {
  const existing = inFlightHistoryLoads.get(token);
  if (existing) {
    return existing;
  }

  const request = apiRequest('/api/bookings/me', {
    method: 'GET',
    token,
  }).finally(() => {
    inFlightHistoryLoads.delete(token);
  });

  inFlightHistoryLoads.set(token, request);
  return request;
}

export function cancelBooking(token, bookingId) {
  return apiRequest(`/api/bookings/${bookingId}/cancel`, {
    method: 'POST',
    token,
  });
}
