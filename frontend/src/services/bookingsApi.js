import { apiRequest } from '../config/api.js';

export function bookEventTickets(token, eventId, tickets) {
  return apiRequest(`/api/events/${eventId}/book`, {
    method: 'POST',
    token,
    body: { tickets },
  });
}
