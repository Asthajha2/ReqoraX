import { useNavigate } from 'react-router-dom';
import { useApp } from '../store/AppContext.jsx';
import { SPECIMENS, MAX_LEN } from '../lib/samples.js';
import Brand from '../components/Brand.jsx';
import ThemeToggle from '../components/ThemeToggle.jsx';

export default function Home() {
  const { user, draft, status, busy, hasSaved, history, set, analyse, restore, openReview, refreshHistory, logout } = useApp();
  const nav = useNavigate();
  const go = async () => { if (await analyse()) nav('/audit/dash'); };
  const load = (s) => set({ draft: s.request, replyDraft: s.reply, status: '' });
  const openHistoryItem = async (id) => { if (await openReview(id)) nav('/audit/dash'); };
  return (
    <div className="land">
      <header className="lh"><Brand /><span className="tag">Evidence-first requirements audit</span><button className="who" onClick={()=>nav('/profile')}>{user.avatar_data ? <img className="who-avatar" src={user.avatar_data} alt=""/> : null}{user.name} · Profile</button><button onClick={() => { logout(); nav('/login'); }}>Sign out</button><ThemeToggle /></header>
      <div className="hero">
        <div>
          <p className="eyebrow">Case file · Project brief intelligence</p>
          <h1>Every requirement needs a <em>receipt</em>.</h1>
          <p className="lead">Paste a client’s message. ReqoraX highlights only what they actually wrote, turns everything else into a question, and never fills a gap with a guess.</p>
          <ol className="how">
            <li><b>01</b><span>Quote</span>Only the client’s own words count as evidence.</li>
            <li><b>02</b><span>Verify</span>Code checks the quote exists; a second check tests that it supports the claim.</li>
            <li><b>03</b><span>Ask</span>Gaps become short, prioritised questions with answer options.</li>
          </ol>
        </div>
        <div className="sheet">
          <div className="sh1"><span>Exhibit A</span><span>Client message</span></div>
          <textarea maxLength={MAX_LEN} aria-label="Client message" placeholder="Paste one project request, e.g. a chat or email from a client…" value={draft} onChange={(e) => set({ draft: e.target.value })} />
          <div className="row"><span className="note" role="status">{status}</span><span className="note cnt">{draft.length} / {MAX_LEN}</span></div>
          <button className="p big" disabled={busy} onClick={go}>{busy ? 'Auditing…' : 'Audit this request →'}</button>
          <div className="demo"><span className="eyebrow">Or load a specimen</span>
            <div className="chips">
              {SPECIMENS.map((s) => <button key={s.label} onClick={() => load(s)}>{s.label}</button>)}
              {hasSaved && <button onClick={async () => { if (await restore()) nav('/audit/dash'); }}>Restore last audit</button>}
              <button onClick={() => set({ draft: '', replyDraft: '', status: '' })}>Clear</button>
            </div></div>
        </div>
      </div>
      <section className="history-panel">
        <div className="history-head"><div><p className="eyebrow">Your workspace</p><h2>Report history</h2><p className="note">Previous audits saved to this account.</p></div><button onClick={refreshHistory}>Refresh</button></div>
        {history.length ? <div className="history-list">{history.map((item) => <button className="history-item" key={item.id} onClick={() => openHistoryItem(item.id)}>
          <span className="history-icon">↗</span><span className="history-copy"><b>{item.title || 'Untitled report'}</b><small>{new Date(item.updated_at || item.created_at).toLocaleString()}</small></span><span className="history-open">Open report →</span>
        </button>)}</div> : <div className="history-empty">No previous reports yet. Run your first audit and save it to see it here.</div>}
      </section>
      <div className="spec"><p className="eyebrow">Specimen</p>
        <div className="paper"><p>Build a <span className="hl">modern</span> e-commerce website with <span className="okm">payment</span> and user login. Deliver it <span className="hl">ASAP</span>.</p></div>
        <div className="ann"><span>“modern”: modern how?</span><span>“ASAP”: which date?</span><span>payment gateway: not stated</span></div>
        <div className="legend"><span className="chip Confirmed">Confirmed</span>stated clearly<span className="chip Unclear">Unclear</span>mentioned, not defined<span className="chip Missing">Missing</span>needed, not mentioned</div></div>
    </div>
  );
}
