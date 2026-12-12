const TOKEN_STORAGE_KEY = 'eventhub_access_token';

export function getStoredToken() {
  try {
    const token = window.localStorage.getItem(TOKEN_STORAGE_KEY);
    return typeof token === 'string' && token.trim() ? token.trim() : null;
  } catch {
    return null;
  }
}

export function storeToken(token) {
  if (typeof token === 'string' && token.trim()) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token.trim());
  }
}

export function clearStoredToken() {
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage cleanup errors in restricted browser contexts.
  }
}
