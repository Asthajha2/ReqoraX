import { useNavigate } from 'react-router-dom';
import { useApp } from '../store/AppContext.jsx';
import Brand from './Brand.jsx';
export const TABS = [['dash', 'Overview'], ['review', 'Evidence'], ['dec', 'Decisions'], ['outs', 'Brief'], ['recon', 'Client reply'], ['log', 'Quote Guard'], ['visual', 'Visual studio'], ['plan', 'Project planner'], ['scope', 'Scope watch'], ['reports', 'Reports'], ['approve', 'Sign-off tracker'], ['collab', 'Collaboration'], ['risk', 'Risk radar']];

export default function Sidebar({ tab }) {
  const { newAudit } = useApp();
  const nav = useNavigate();
  return <aside className="side">
    <Brand />
    <nav id="tabs">{TABS.map(([k, label], n) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => nav(`/audit/${k}`)}><b>{String(n + 1).padStart(2, '0')}</b>{label}</button>)}</nav>
    <div className="sidebtm"><button className="p" onClick={() => { newAudit(); nav('/'); }}>+ New audit</button></div>
  </aside>;
}
