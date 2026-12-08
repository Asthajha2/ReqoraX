/**
 * API client for the upcoming FastAPI + PostgreSQL backend.
 * Set VITE_API_URL (e.g. http://localhost:8000) to enable. All routes live under /api/v1.
 * See README.md for the full contract.
 */
const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
export const backendEnabled = !!BASE;
const TOKEN_KEY = 'reqorax:token';
export const token = { get: () => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } }, set: (t) => { try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch { /* storage unavailable */ } } };

export class ApiError extends Error { constructor(status, message) { super(message); this.status = status; } }

async function http(method, path, body) {
  const t = token.get();
  const res = await fetch(`${BASE}/api/v1${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: `Bearer ${t}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    let detail = res.statusText;
    try { detail = (await res.json()).detail || detail; } catch { /* non-JSON error */ }
    throw new ApiError(res.status, typeof detail === 'string' ? detail : 'Request failed');
  }
  return res.status === 204 ? null : res.json();
}

export const api = {
  auth: {
    signup: (b) => http('POST', '/auth/signup', b), // {name,email,password} -> {token,user}
    login: (b) => http('POST', '/auth/login', b),    // {email,password}      -> {token,user}
    me: () => http('GET', '/auth/me'),               //                      -> {user}
  },
  analyse: (text) => http('POST', '/analyse', { text }),                       // -> {review}
  reconcile: (reviewId, reply) => http('POST', `/reviews/${reviewId}/reconcile`, { reply }), // -> {review}
  reviews: {
    list: () => http('GET', '/reviews'),
    get: (id) => http('GET', `/reviews/${id}`),
    create: (payload) => http('POST', '/reviews', payload),
    update: (id, payload) => http('PUT', `/reviews/${id}`, payload),
    remove: (id) => http('DELETE', `/reviews/${id}`),
  },
};
