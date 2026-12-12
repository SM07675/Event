const DEFAULT_API_BASE_URL = 'http://127.0.0.1:8000';

export function getApiBaseUrl() {
  const configured = import.meta.env.VITE_API_BASE_URL;
  const base = configured && configured.trim() ? configured.trim() : DEFAULT_API_BASE_URL;
  return base.replace(/\/+$/, '');
}

export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

function extractErrorMessage(payload, status) {
  if (status >= 500) {
    return 'Something went wrong on the server. Please try again.';
  }

  if (payload && typeof payload.detail === 'string' && payload.detail.trim()) {
    return payload.detail;
  }

  if (payload && Array.isArray(payload.detail) && payload.detail.length > 0) {
    const messages = payload.detail
      .map((item) => (item && typeof item.msg === 'string' ? item.msg.trim() : ''))
      .filter(Boolean);
    if (messages.length > 0) {
      return messages.join(' ');
    }
  }

  return 'Request could not be completed. Please try again.';
}

export async function apiRequest(path, { method = 'GET', body, token, signal } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${getApiBaseUrl()}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw error;
    }
    throw new ApiError('Unable to connect to the server. Please try again.');
  }

  let payload = null;
  const text = await response.text();
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    throw new ApiError(extractErrorMessage(payload, response.status), response.status);
  }

  return payload;
}
