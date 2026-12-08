import { api, backendEnabled } from './api.js';
import { getAI } from './ai.js';
import { runAnalysis, reconcileReply, toJSON, reattachKw } from '../lib/engine.js';

/* Facade used by the store. Tries the backend when configured, otherwise (or on failure) uses the local engine. */
export async function analyse(text) {
  if (backendEnabled) {
    try { const { review } = await api.analyse(text); return reattachKw(review); }
    catch (e) { const R = await runAnalysis(text, await getAI()); R.notes.unshift(`Backend unavailable (${e.message}): used the local engine.`); return R; }
  }
  return runAnalysis(text, await getAI());
}
export async function reconcile(review, reply) {
  if (backendEnabled && review.serverId) {
    try { const { review: r } = await api.reconcile(review.serverId, reply); return reattachKw(r); } catch { /* fall back */ }
  }
  return reconcileReply(review, reply, await getAI());
}

const key = (u) => `reqorax:last:${u.email}`;
const historyKey = (u) => `reqorax:history:${u.email}`;
export async function listReviews(user) {
  if (backendEnabled) return api.reviews.list();
  try { return JSON.parse(localStorage.getItem(historyKey(user)) || '[]'); } catch { return []; }
}
export async function loadReviewById(user, id) {
  if (backendEnabled) {
    const d = await api.reviews.get(id);
    if (!d?.review) return null;
    d.review = reattachKw(d.review);
    return d;
  }
  const all = JSON.parse(localStorage.getItem(historyKey(user)) || '[]');
  const item = all.find((x) => x.id === id);
  if (!item) return null;
  const d = item.snapshot;
  d.review = reattachKw(d.review);
  return d;
}

export async function saveReview(user, snapshot) {
  const payload = { ...snapshot, review: toJSON(snapshot.review) };
  if (backendEnabled) { const r = snapshot.review.serverId ? await api.reviews.update(snapshot.review.serverId, payload) : await api.reviews.create(payload); snapshot.review.serverId = r.id; return; }
  const all = JSON.parse(localStorage.getItem(historyKey(user)) || '[]');
  const id = snapshot.review.serverId || `local-${Date.now()}`;
  snapshot.review.serverId = id;
  const entry = { id, title: (snapshot.review.text || 'Untitled review').slice(0, 70), created_at: new Date().toISOString(), updated_at: new Date().toISOString(), snapshot: payload };
  const idx = all.findIndex((x) => x.id === id);
  if (idx >= 0) all[idx] = { ...all[idx], ...entry, created_at: all[idx].created_at };
  else all.unshift(entry);
  localStorage.setItem(historyKey(user), JSON.stringify(all));
  localStorage.setItem(key(user), JSON.stringify(payload));
}
export async function loadReview(user) {
  let d = null;
  if (backendEnabled) { const list = await api.reviews.list(); if (list.length) d = await api.reviews.get(list[0].id); }
  else d = JSON.parse(localStorage.getItem(key(user)) || 'null');
  if (!d?.review) return null;
  d.review = reattachKw(d.review); return d;
}
export async function hasSaved(user) { try { return (await listReviews(user)).length > 0; } catch { return false; } }
