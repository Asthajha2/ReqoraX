import { useMemo, useState } from 'react';
import { useApp } from '../store/AppContext.jsx';

const live = (items) => (items || []).filter((item) => !item.dismissed);
const scoreOf = (item) => {
  const priority = item.prio === 'High' ? 3 : item.prio === 'Medium' ? 2 : 1;
  const status = item.label === 'Missing' ? 2 : item.label === 'Unclear' ? 1 : 0;
  return priority * status;
};
const actionFor = (item) => {
  if (item.label === 'Missing') return 'Ask the client to define this requirement before estimation.';
  if (item.label === 'Unclear') return 'Offer clear options and obtain written confirmation.';
  return 'Keep the source quote attached and verify acceptance during QA.';
};
const csvCell = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

export default function RiskRadar() {
  const { review } = useApp();
  const [filter, setFilter] = useState('All');
  const items = useMemo(() => live(review.items).filter((item) => item.label !== 'Confirmed').map((item) => ({ ...item, riskScore: scoreOf(item), action: actionFor(item) })).sort((a, b) => b.riskScore - a.riskScore), [review.items]);
  const visible = filter === 'All' ? items : items.filter((item) => item.label === filter);
  const high = items.filter((item) => item.prio === 'High').length;
  const medium = items.filter((item) => item.prio === 'Medium').length;
  const totalScore = items.reduce((sum, item) => sum + item.riskScore, 0);
  const riskLevel = totalScore >= 15 || high >= 3 ? 'High' : totalScore >= 6 || high > 0 ? 'Moderate' : 'Low';
  const exportCSV = () => {
    const rows = [['ID', 'Finding', 'Status', 'Priority', 'Category', 'Source quote', 'Risk score', 'Recommended action'], ...items.map((x) => [x.rid, x.text, x.label, x.prio, x.cat, x.quote || '', x.riskScore, x.action])];
    download('reqorax-risk-register.csv', rows.map((r) => r.map(csvCell).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
  };
  const exportJSON = () => download('reqorax-risk-register.json', JSON.stringify({ project: review.text, generatedAt: new Date().toISOString(), riskLevel, totalScore, items }, null, 2), 'application/json');

  return <div className="panel risk-radar">
    <p className="eyebrow">13 · Risk intelligence</p>
    <div className="hello"><div><h2>Project <em>Risk Radar</em></h2><p className="mu" style={{ margin: 0 }}>A transparent prioritisation view of unresolved requirements. It does not invent risks beyond the audit findings.</p></div><div className="row"><button onClick={exportCSV}>Export CSV</button><button onClick={exportJSON}>Export JSON</button></div></div>
    <div className="risk-summary">
      <div className="risk-total"><small>Overall exposure</small><b>{riskLevel}</b><span>{totalScore} weighted points · indicative only</span></div>
      <div><small>Open findings</small><b>{items.length}</b></div><div><small>High priority</small><b>{high}</b></div><div><small>Medium priority</small><b>{medium}</b></div>
    </div>
    <section><div className="risk-section-head"><div><h3>Risk register</h3><p className="note">Missing and unclear requirements are ranked by priority. Confirmed findings are excluded.</p></div><select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter findings"><option>All</option><option>Missing</option><option>Unclear</option></select></div>
      {!visible.length ? <div className="history-empty">No open findings in this filter. Your current brief has no unresolved items here.</div> : <div className="risk-list">{visible.map((item) => <article className={`risk-item ${item.label}`} key={item.id}>
        <div className="risk-item-top"><span className="risk-id">{item.rid || `REQ-${item.id}`}</span><span className={`chip ${item.label}`}>{item.label}</span><span className={`risk-priority ${item.prio?.toLowerCase()}`}>{item.prio || 'Low'} priority</span><b className="risk-score">{item.riskScore} pts</b></div>
        <h4>{item.text || item.claim || 'Untitled requirement'}</h4>
        {item.quote && <blockquote>“{item.quote}”</blockquote>}
        <p className="note">Category: {item.cat || 'Unclassified'}</p><div className="risk-action"><b>Next action</b><span>{item.action}</span></div>
      </article>)}</div>}
    </section>
    <section className="box"><h3>How the score works</h3><p className="note">Priority weight: High = 3, Medium = 2, Low = 1. Status weight: Missing = 2, Unclear = 1. Risk points = priority weight × status weight. This is a triage aid, not a financial, security or delivery prediction.</p><div className="risk-legend"><span><i className="high"/>High priority</span><span><i className="medium"/>Medium priority</span><span><i className="low"/>Low priority</span></div></section>
  </div>;
}
