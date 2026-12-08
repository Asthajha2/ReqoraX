import { useNavigate } from 'react-router-dom';
import { useApp } from '../store/AppContext.jsx';
import FindingCard from './FindingCard.jsx';
import CopyButton from './CopyButton.jsx';

const live = (R) => R.items.filter((i) => !i.dismissed);

export function Overview() {
  const { review: R, save, saveMsg } = useApp();
  const nav = useNavigate();
  const L = live(R), n = (l) => L.filter((i) => i.label === l).length, open = L.filter((i) => i.label !== 'Confirmed');
  const hi = open.filter((i) => i.prio === 'High').length, tot = n('Confirmed') + n('Unclear') + n('Missing');
  const sc = hi * 2 + open.filter((i) => i.prio === 'Medium').length + R.contra.length * 2, lv = sc >= 8 ? 'High' : sc >= 4 ? 'Medium' : 'Low';
  const ledger = [['Confirmed', n('Confirmed'), 'Quoted and verified', 'ok'], ['Unclear', n('Unclear'), 'Mentioned, not defined', 'un'], ['Missing', n('Missing'), 'Needed, not stated', 'ms'], ['Blocking', hi, 'High-priority open', 'ms']];
  return (
    <div className="panel">
      <div className="hello"><div><p className="eyebrow">Case summary</p><h2>Brief <em>review</em></h2><p className="mu" style={{ margin: 0 }}>Check this before anything goes to the client.</p></div>
        <div className="row" style={{ margin: 0 }}><button onClick={save}>Save review</button><button className="p" onClick={() => nav('/audit/review')}>Open evidence →</button></div></div>
      <p className="note">{saveMsg}</p><div className="note">{R.notes.join(' ')}</div>
      <div className="sum">{ledger.map(([t, v, s, c]) => <div key={t} className={`led ${c}`}><small>{t}</small><b>{v}</b><span>{s}</span></div>)}</div>
      <div className="two">
        <div className="box"><h3>Brief readiness</h3>
          <p className="note" style={{ margin: 0 }}>{tot ? Math.round(n('Confirmed') / tot * 100) : 0}% of tracked items are confirmed. The rest are questions for the client.</p>
          <div className="tape">{[['Confirmed', 'ok'], ['Unclear', 'un'], ['Missing', 'ms']].map(([l, c]) => n(l) > 0 && <i key={l} className={c} style={{ flex: n(l) }} title={`${l} ${n(l)}`}>{l} {n(l)}</i>)}</div></div>
        <div className="box"><h3>What blocks the estimate</h3>
          {['High', 'Medium', 'Low'].map((p) => { const k = open.filter((i) => i.prio === p).length; return <div className="pb" key={p}><div><span>{p}</span><b>{k}</b></div><u><i style={{ width: `${open.length ? k / open.length * 100 : 0}%` }} /></u></div>; })}
          <p className="note">Provisional risk: {lv}. {hi} high-priority gaps and {R.contra.length} contradictions can change cost and delivery time. A rough indicator, not an estimate.</p></div>
      </div>
    </div>
  );
}

export function Evidence() {
  const { review: R, hl } = useApp();
  return (
    <div className="panel"><p className="eyebrow">02 · Evidence</p>
      <div>{R.contra.map((x) => <div key={x} className="card Missing">⚠ Possible contradiction: {x} Ask the client which one is correct.</div>)}</div>
      <div className="banner">Gate 3: edit, accept or dismiss anything wrong. Dismissed items stay out of the brief. <span className="chip Unclear">{R.mode === 'ai' ? 'AI + Quote Guard' : 'Rules mode'}</span></div>
      <div className="grid">
        <section><h3>Original wording</h3>
          <div className="orig">{hl ? <>{R.text.slice(0, hl.i)}<mark>{R.text.substr(hl.i, hl.len)}</mark>{R.text.slice(hl.i + hl.len)}</> : R.text}</div>
          <p className="note">Click any card to highlight its quote here.</p></section>
        <section><h3>Findings</h3>
          {[['Confirmed', '✔'], ['Unclear', '?'], ['Missing', '✖']].map(([lab, ic]) => { const L = R.items.filter((i) => i.label === lab); return (
            <div key={lab}><h2>{ic} {lab} ({L.filter((i) => !i.dismissed).length})</h2>{!L.length && <p className="note">None.</p>}{L.map((i) => <FindingCard key={i.id} item={i} />)}</div>); })}
        </section>
      </div>
    </div>
  );
}

export function Decisions() {
  const { review: R } = useApp();
  const D = R.items.filter((i) => i.options && i.label !== 'Confirmed' && !i.dismissed);
  return (
    <div className="panel"><p className="eyebrow">03 · Decisions</p>
      <section><h3>Decision Cards <span className="note">vague words become decisions with options</span></h3>
        {!D.length && <p className="note">No vague terms found.</p>}
        {D.map((i) => <div key={i.id} className="card Unclear"><div><b>{i.quote ? `“${i.quote}” → ` : ''}</b>{i.decision}</div><div>{i.options.map((o) => <span key={o} className="opt">{o}</span>)}</div><div className="pr">Priority: {i.prio} (options are choices to offer, never assumptions)</div></div>)}
      </section>
    </div>
  );
}

export function Outputs() {
  const { outs, dispatch } = useApp();
  const cols = [['brief', 'Brief'], ['chk', 'Deliverables checklist'], ['qs', 'Client questions (prioritised)']];
  return (
    <div className="panel"><p className="eyebrow">04 · Brief</p>
      <section><h3>Outputs <span className="note">editable and copy-ready</span></h3>
        <div className="three">{cols.map(([k, t]) => <div key={k}><b>{t}</b><textarea className="out" value={outs[k]} onChange={(e) => dispatch({ type: 'out', k, v: e.target.value })} /><div className="row"><CopyButton text={outs[k]} /></div></div>)}</div>
        <div className="row"><button onClick={() => dispatch({ type: 'rebuild' })}>Rebuild outputs from findings</button><span className="note">Outputs update automatically until you edit them by hand.</span></div>
      </section>
    </div>
  );
}

export function ClientReply() {
  const { review: R, replyDraft, replyStatus, busy, set, reconcile } = useApp();
  return (
    <div className="panel"><p className="eyebrow">05 · Client reply</p>
      <section><h3>Reply Reconciler</h3><p className="note">Paste the client’s reply. Answers are matched to open items, quoted and logged.</p>
        <textarea placeholder="Paste the client’s reply…" value={replyDraft} onChange={(e) => set({ replyDraft: e.target.value })} />
        <div className="row"><button className="p" disabled={busy} onClick={reconcile}>Reconcile reply</button><span className="note" role="status">{replyStatus}</span></div>
        {R.changes.length > 0 && <div><h2>Change log</h2><ul>{R.changes.map((x, n) => <li key={n}>{x}</li>)}</ul></div>}
      </section>
    </div>
  );
}

export function QuoteGuard() {
  const { review: R } = useApp();
  const rows = R.log.length ? R.log : [`No rejections: every proposed quote passed Gate 1${R.mode === 'ai' ? ' and Gate 2.' : '.'}`];
  return (
    <div className="panel"><p className="eyebrow">06 · Quote Guard</p>
      <section><h3>Quote Guard log</h3><p className="note">Gate 1: the quote must exist in the request. Gate 2: an AI check that the quote supports the claim.</p><ul>{rows.map((x, n) => <li key={n}>{x}</li>)}</ul></section>
    </div>
  );
}
