import { useNavigate } from 'react-router-dom';
import { useApp } from '../store/AppContext.jsx';
import Brand from './Brand.jsx';
import ThemeToggle from './ThemeToggle.jsx';
export const TABS = [['dash', 'Overview'], ['review', 'Evidence'], ['dec', 'Decisions'], ['outs', 'Brief'], ['recon', 'Client reply'], ['log', 'Quote Guard'], ['visual', 'Visual studio'], ['plan', 'Project planner'], ['scope', 'Scope watch'], ['reports', 'Reports'], ['approve', 'Sign-off tracker']];

export default function Sidebar({ tab }) {
  const { user, review, logout, newAudit } = useApp();
  const nav = useNavigate();
  const checks = ['Quote Guard checks source evidence', `Analysis mode: ${review.mode === 'ai' ? 'AI-assisted' : 'rules-based'}`, 'Visuals and estimates are provisional', 'People make every final decision'];
  return (
    <aside className="side">
      <Brand />
      <nav id="tabs">{TABS.map(([k, label], n) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => nav(`/audit/${k}`)}><b>{String(n + 1).padStart(2, '0')}</b>{label}</button>)}</nav>
      <div className="prov"><p>How this was checked</p><div>{checks.map((c) => <span key={c}>{c}</span>)}</div></div>
      <div className="acct"><span>{user.name}</span><button onClick={() => { logout(); nav('/login'); }}>Sign out</button></div>
      <div className="sidebtm"><button className="p" onClick={() => { newAudit(); nav('/'); }}>+ New audit</button><ThemeToggle /></div>
    </aside>
  );
}
