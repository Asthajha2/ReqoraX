import { useParams, Navigate } from 'react-router-dom';
import Sidebar, { TABS } from '../components/Sidebar.jsx';
import WorkspaceTopbar from '../components/WorkspaceTopbar.jsx';
import { Overview, Evidence, Decisions, Outputs, ClientReply, QuoteGuard } from '../components/panels.jsx';
import { VisualStudio, Planning, ScopeManager, Reports, ApprovalTracker } from '../components/advanced-panels.jsx';
import { CollaborationHub } from './Collaboration.jsx';
import RiskRadar from './RiskRadar.jsx';

const PANELS = { dash: Overview, review: Evidence, dec: Decisions, outs: Outputs, recon: ClientReply, log: QuoteGuard, visual: VisualStudio, plan: Planning, scope: ScopeManager, reports: Reports, approve: ApprovalTracker, collab: CollaborationHub, risk: RiskRadar };
export default function Workspace() {
  const { tab = 'dash' } = useParams();
  if (!TABS.some(([k]) => k === tab)) return <Navigate to="/audit/dash" replace />;
  const Panel = PANELS[tab];
  return <div className="shell"><Sidebar tab={tab} /><main><WorkspaceTopbar /><Panel /></main></div>;
}
