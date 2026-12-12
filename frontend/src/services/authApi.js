import { apiRequest } from '../config/api.js';

const inFlightSessionChecks = new Map();

export function registerUser({ email, password }) {
  return apiRequest('/api/auth/register', {
    method: 'POST',
    body: { email, password },
  });
}

export function loginUser({ email, password }) {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    body: { email, password },
  });
}

export function fetchCurrentUser(token) {
  const existing = inFlightSessionChecks.get(token);
  if (existing) {
    return existing;
  }

  const request = apiRequest('/api/auth/me', {
    method: 'GET',
    token,
  }).finally(() => {
    inFlightSessionChecks.delete(token);
  });

  inFlightSessionChecks.set(token, request);
  return request;
}
