import { createContext, useContext, useReducer, useEffect, useMemo, useRef } from 'react';
import { buildOutputs, openItems } from '../lib/engine.js';
import { MAX_LEN } from '../lib/samples.js';
import * as auth from '../services/authService.js';
import * as reviews from '../services/reviewService.js';
import { backendEnabled } from '../services/api.js';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);
const KEYS = ['brief', 'chk', 'qs'];
const init = { ready: false, user: null, review: null, outs: { brief: '', chk: '', qs: '' }, dirty: {}, hl: null, busy: false, draft: '', replyDraft: '', status: '', replyStatus: '', saveMsg: '', hasSaved: false, history: [] };

function withOuts(st, review, dirty = st.dirty) {
  const built = buildOutputs(review), outs = { ...st.outs };
  KEYS.forEach((k) => { if (!dirty[k]) outs[k] = built[k]; });
  return { ...st, review, outs, dirty };
}
function reducer(st, a) {
  switch (a.type) {
    case 'set': return { ...st, ...a.p };
    case 'reset': return { ...init, ready: true, user: a.user !== undefined ? a.user : st.user };
    case 'analysed': return withOuts({ ...st, hl: null, replyStatus: '' }, a.review, {});
    case 'review': return withOuts(st, a.review);
    case 'patch': { const review = structuredClone(st.review); Object.assign(review.items.find((i) => i.id === a.id), a.patch); return withOuts(st, review); }
    case 'out': return { ...st, outs: { ...st.outs, [a.k]: a.v }, dirty: { ...st.dirty, [a.k]: true } };
    case 'rebuild': return withOuts(st, st.review, {});
    case 'restore': return { ...st, review: a.d.review, outs: a.d.outs, dirty: a.d.dirty || {}, draft: a.d.draft || a.d.review.text, replyDraft: a.d.replyDraft || '', hl: null };
    default: return st;
  }
}

export function AppProvider({ children }) {
  const [st, dispatch] = useReducer(reducer, init);
  const ref = useRef(st); ref.current = st;
  const set = (p) => dispatch({ type: 'set', p });

  useEffect(() => { auth.restoreSession().then((user) => set({ user, ready: true })); }, []);
  useEffect(() => {
    if (st.user) {
      reviews.listReviews(st.user).then((history) => set({ history, hasSaved: history.length > 0 })).catch(() => set({ history: [], hasSaved: false }));
    }
  }, [st.user]);

  const actions = useMemo(() => ({
    set, dispatch,
    async login(c) { const user = await auth.login(c); dispatch({ type: 'reset', user }); },
    async signup(c) { const user = await auth.signup(c); dispatch({ type: 'reset', user }); },
    logout() { auth.logout(); dispatch({ type: 'reset', user: null }); },
    newAudit() { dispatch({ type: 'set', p: { review: null, dirty: {}, hl: null, status: '', replyDraft: '', replyStatus: '', saveMsg: '' } }); },
    async analyse() {
      const text = ref.current.draft.trim();
      if (!text) { set({ status: 'Paste a request first.' }); return false; }
      if (text.length > MAX_LEN) { set({ status: 'Too long: 4,000 character limit.' }); return false; }
      set({ busy: true, status: '' });
      try { dispatch({ type: 'analysed', review: await reviews.analyse(text) }); set({ status: 'Done.' }); await reviews.listReviews(ref.current.user).then((history) => set({ history, hasSaved: history.length > 0 })).catch(() => {}); return true; }
      catch (e) { set({ status: e.message || 'Analysis failed.' }); return false; }
      finally { set({ busy: false }); }
    },
    async reconcile() {
      const { review, replyDraft } = ref.current, r = replyDraft.trim();
      if (!r) return set({ replyStatus: 'Paste the client’s reply first.' });
      if (!openItems(review).length) return set({ replyStatus: 'Nothing open to reconcile.' });
      set({ busy: true, replyStatus: 'Reconciling…' });
      try {
        const before = review.changes.length, next = await reviews.reconcile(review, r);
        dispatch({ type: 'review', review: next });
        set({ replyStatus: next.changes.length > before ? 'Brief updated. See change log.' : 'No open item matched this reply.' });
      } catch (e) { set({ replyStatus: e.message || 'Reconcile failed.' }); } finally { set({ busy: false }); }
    },
    async refreshHistory() {
      if (!ref.current.user) return;
      try { const history = await reviews.listReviews(ref.current.user); set({ history, hasSaved: history.length > 0 }); } catch { /* keep current history */ }
    },
    async openReview(id) {
      try {
        const d = await reviews.loadReviewById(ref.current.user, id);
        if (!d) return false;
        dispatch({ type: 'restore', d });
        return true;
      } catch { return false; }
    },
    async save() {
      const { user, review, outs, dirty, draft, replyDraft } = ref.current;
      try { await reviews.saveReview(user, { review, outs, dirty, draft, replyDraft }); set({ saveMsg: backendEnabled ? 'Saved to your ReqoraX account.' : 'Saved locally in this browser only.', hasSaved: true }); await reviews.listReviews(user).then((history) => set({ history })); }
      catch { set({ saveMsg: 'Saving is not available right now.' }); }
    },
    async restore() {
      try { const d = await reviews.loadReview(ref.current.user); if (d) { dispatch({ type: 'restore', d }); return true; } } catch { /* ignore */ }
      set({ status: 'Could not restore the saved review.' }); return false;
    },
  }), []);
  return <Ctx.Provider value={{ ...st, ...actions }}>{children}</Ctx.Provider>;
}
