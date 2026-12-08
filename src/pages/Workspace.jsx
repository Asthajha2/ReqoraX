import { useParams, Navigate } from 'react-router-dom';
import Sidebar, { TABS } from '../components/Sidebar.jsx';
import { Overview, Evidence, Decisions, Outputs, ClientReply, QuoteGuard } from '../components/panels.jsx';
import { VisualStudio, Planning, ScopeManager, Reports, ApprovalTracker } from '../components/advanced-panels.jsx';

const PANELS = { dash: Overview, review: Evidence, dec: Decisions, outs: Outputs, recon: ClientReply, log: QuoteGuard, visual: VisualStudio, plan: Planning, scope: ScopeManager, reports: Reports, approve: ApprovalTracker };
export default function Workspace() {
  const { tab = 'dash' } = useParams();
  if (!TABS.some(([k]) => k === tab)) return <Navigate to="/audit/dash" replace />;
  const Panel = PANELS[tab];
  return <div className="shell"><Sidebar tab={tab} /><main><Panel /></main></div>;
}
