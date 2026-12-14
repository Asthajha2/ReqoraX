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
    updateProfile: (data) => http('PUT', '/auth/profile', data),
    setPin: (data) => http('PUT', '/auth/pin', data),
    verifyPin: (pin) => http('POST', '/auth/pin/verify', { pin }),
  },
  analyse: (text) => http('POST', '/analyse', { text }),                       // -> {review}
  reconcile: (reviewId, reply) => http('POST', `/reviews/${reviewId}/reconcile`, { reply }), // -> {review}
  team: {
    get: (id) => http('GET', `/reviews/${id}/team`),
    invite: (id, data) => http('POST', `/reviews/${id}/team/invitations`, data),
    invitations: (id) => http('GET', `/reviews/${id}/team/invitations`),
    myInvitations: () => http('GET', '/team/invitations/inbox'),
    projects: () => http('GET', '/team/projects'),
    revokeInvitation: (id, invitationId) => http('POST', `/reviews/${id}/team/invitations/${invitationId}/revoke`, {}),
    resendInvitation: (id, invitationId) => http('POST', `/reviews/${id}/team/invitations/${invitationId}/resend`, {}),
    accept: (inviteToken) => http('POST', `/team/invitations/${inviteToken}/accept`, {}),
    saveDocument: (id, data) => http('PUT', `/reviews/${id}/team/document`, data),
    comment: (id, data) => http('POST', `/reviews/${id}/team/comments`, data),
    addTask: (id, data) => http('POST', `/reviews/${id}/team/tasks`, data),
    updateTask: (id, taskId, data) => http('PATCH', `/reviews/${id}/team/tasks/${taskId}`, data),
  },
  collaboration: {
    owner: (id) => http('GET', `/reviews/${id}/collaboration`),
    create: (id) => http('POST', `/reviews/${id}/collaboration`),
    update: (id, data) => http('PUT', `/reviews/${id}/collaboration`, data),
    publicGet: async (shareToken) => {
      const r = await fetch(`${BASE}/api/v1/collaboration/${shareToken}`);
      if (!r.ok) throw new ApiError(r.status, 'Could not open shared review.');
      return r.json();
    },
    feedback: async (shareToken, data) => {
      const r = await fetch(`${BASE}/api/v1/collaboration/${shareToken}/feedback`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
      });
      if (!r.ok) throw new ApiError(r.status, 'Could not submit feedback.');
      return r.json();
    },
    intake: async (intakeToken, data) => {
      const r = await fetch(`${BASE}/api/v1/intake/${intakeToken}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
      });
      if (!r.ok) throw new ApiError(r.status, 'Could not send intake message.');
      return r.json();
    },
  },
  reviews: {
    list: () => http('GET', '/reviews'),
    get: (id) => http('GET', `/reviews/${id}`),
    create: (payload) => http('POST', '/reviews', payload),
    update: (id, payload) => http('PUT', `/reviews/${id}`, payload),
    remove: (id) => http('DELETE', `/reviews/${id}`),
  },
};
