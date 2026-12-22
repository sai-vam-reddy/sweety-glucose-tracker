const BASE = import.meta.env.VITE_API_URL || '/api';
const KEY = 'sweety_session';

// The login is kept in localStorage. It can be blocked in private windows, so every use is wrapped.
export function loadSession() {
  try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
}
export function saveSession(session) {
  try { session ? localStorage.setItem(KEY, JSON.stringify(session)) : localStorage.removeItem(KEY); } catch { /* ignore */ }
}

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

// Calls the API. On failure it throws an Error whose message is safe to show the user.
export async function api(path, { method = 'GET', body } = {}) {
  const token = loadSession()?.token;
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers: { ...(body && { 'content-type': 'application/json' }), ...(token && { authorization: `Bearer ${token}` }) },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new Error('Cannot reach the server. Please check your connection.');
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized(); // token expired
    const err = new Error(data.error || 'Something went wrong.');
    err.field = data.field;
    throw err;
  }
  return data;
}
