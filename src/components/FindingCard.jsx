import { useState } from 'react';
import { useApp } from '../store/AppContext.jsx';
import { findIn } from '../lib/engine.js';
const ICON = { Confirmed: '✔', Unclear: '?', Missing: '✖' };

export default function FindingCard({ item: i }) {
  const { review, dispatch } = useApp();
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(i.text);
  const patch = (p) => dispatch({ type: 'patch', id: i.id, patch: p });
  const stop = (fn) => (e) => { e.stopPropagation(); fn(); };
  const select = () => dispatch({ type: 'set', p: { hl: i.source === 'request' ? findIn(review.text, i.quote) : null } });
  return (
    <div className={`card ${i.label}${i.dismissed ? ' gone' : ''}`} onClick={select}>
      <span className={`chip ${i.label}`}>{ICON[i.label]} {i.label}</span><span className="q">{i.rid} </span>
      {editing ? <input value={val} aria-label="Edit text" onChange={(e) => setVal(e.target.value)} onClick={(e) => e.stopPropagation()} /> : i.text}
      {i.quote && <div className="q">{(i.source === 'client reply' ? 'Client reply: ' : 'Quote: ')}“{i.quote}”</div>}
      {!i.quote && i.label === 'Missing' && <div className="q">Not stated in the request. {i.prio} priority.</div>}
      {i.note && <div className="q">{i.note}</div>}
      {i.hist.length > 1 && <div className="q">History: {i.hist.map((h) => h.e).join(' → ')}</div>}
      <div className="btns">
        {editing ? <>
          <button onClick={stop(() => { patch({ text: val.trim() || i.text }); setEditing(false); })}>Save</button>
          <button onClick={stop(() => { setVal(i.text); setEditing(false); })}>Cancel</button>
        </> : <>
          {i.label === 'Confirmed' && <><button onClick={stop(() => patch({ accepted: !i.accepted }))}>{i.accepted ? 'Accepted ✔' : 'Accept'}</button><button onClick={stop(() => { setVal(i.text); setEditing(true); })}>Edit</button></>}
          <button onClick={stop(() => patch({ dismissed: !i.dismissed }))}>{i.dismissed ? 'Restore' : 'Dismiss'}</button>
        </>}
      </div>
    </div>
  );
}
