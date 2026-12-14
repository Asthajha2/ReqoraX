import { api, backendEnabled, token } from './api.js';
/* Local mode: demo-level accounts in localStorage (not real security). Backend mode: JWT via FastAPI. */
const UK = 'reqorax:users', SK = 'reqorax:session', mem = { users: {}, session: null };
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? d; } catch { return mem[k === UK ? 'users' : 'session'] ?? d; } };
const write = (k, v) => { mem[k === UK ? 'users' : 'session'] = v; try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } };

async function hash(pw, salt) {
  try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${pw}`)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); }
  catch { let h = 5381; for (const c of salt + pw) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return `x${h}`; }
}
const newSalt = () => { try { return [...crypto.getRandomValues(new Uint8Array(8))].map((x) => x.toString(16)).join(''); } catch { return String(Math.random()).slice(2); } };
function validate({ email, password, name }, signup) {
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('Enter a valid email address.');
  if (password.length < 8) throw new Error('Password must be at least 8 characters.');
  if (signup && !name.trim()) throw new Error('Enter your name.');
}
export async function signup({ name, email, password }) {
  email = email.trim().toLowerCase(); validate({ name, email, password }, true);
  if (backendEnabled) { const r = await api.auth.signup({ name, email, password }); token.set(r.token); write(SK, r.user); return r.user; }
  const U = read(UK, {}); if (U[email]) throw new Error('An account with this email already exists. Sign in instead.');
  const salt = newSalt(); U[email] = { name: name.trim(), salt, hash: await hash(password, salt) }; write(UK, U);
  const user = { email, name: name.trim() }; write(SK, user); return user;
}
export async function login({ email, password }) {
  email = email.trim().toLowerCase(); validate({ email, password }, false);
  if (backendEnabled) { const r = await api.auth.login({ email, password }); token.set(r.token); write(SK, r.user); return r.user; }
  const u = read(UK, {})[email];
  if (!u || u.hash !== await hash(password, u.salt)) throw new Error('Incorrect email or password.');
  const user = { email, name: u.name }; write(SK, user); return user;
}
export function logout() { token.set(null); write(SK, null); try { sessionStorage.removeItem('reqorax:pin-unlocked'); } catch { /* unavailable */ } }
export async function restoreSession() {
  const s = read(SK, null);
  if (!s?.email) return null;
  if (backendEnabled) { try { return (await api.auth.me()).user; } catch { logout(); return null; } }
  return s;
}
