import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider, useApp } from './store/AppContext.jsx';
import Auth from './pages/Auth.jsx';
import Home from './pages/Home.jsx';
import Workspace from './pages/Workspace.jsx';
import Profile from './pages/Profile.jsx';
import Invitations from './pages/Invitations.jsx';
import { api } from './services/api.js';
import { useState } from 'react';
import { ClientPortal, JoinTeam } from './pages/Collaboration.jsx';
import { useParams } from 'react-router-dom';
function ClientRoute(){ const { token } = useParams(); return <ClientPortal token={token} />; }
function JoinRoute(){ const { token } = useParams(); const { ready, user } = useApp(); if (!ready) return null; if (!user) return <div className="land"><h1>Team invitation</h1><p>First sign in or create an account using the email address the invitation was sent to.</p><a href="#/login">Go to login</a><p>After signing in, reopen the invitation link.</p></div>; return <JoinTeam inviteToken={token} />; }

function PinGate({ children }) {
  const { user } = useApp(); const [pin,setPin] = useState(''); const [error,setError] = useState(''); const [unlocked,setUnlocked] = useState(() => sessionStorage.getItem('reqorax:pin-unlocked') === 'yes');
  if (!user?.pin_enabled || unlocked) return children;
  const unlock = async (e) => { e.preventDefault(); try { await api.auth.verifyPin(pin); sessionStorage.setItem('reqorax:pin-unlocked','yes'); setUnlocked(true); setError(''); } catch { setError('Incorrect PIN. Please try again.'); setPin(''); } };
  return <div className="pin-gate"><form onSubmit={unlock}><p className="eyebrow">Extra security</p><h1>Welcome back</h1><p>Enter your ReqoraX PIN to unlock your workspace.</p><input autoFocus type="password" inputMode="numeric" maxLength={6} value={pin} onChange={e=>setPin(e.target.value.replace(/\D/g,'').slice(0,6))} placeholder="Enter PIN"/><button className="p" disabled={pin.length<4}>Unlock workspace</button>{error && <p role="alert">{error}</p>}</form></div>;
}
function Guard({ needReview, children }) {
  const { ready, user, review } = useApp();
  if (!ready) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (needReview && !review) return <Navigate to="/" replace />;
  return <PinGate>{children}</PinGate>;
}
export default function App() {
  return (
    <AppProvider>
      <HashRouter future={{v7_startTransition:true,v7_relativeSplatPath:true}}>
        <Routes>
          <Route path="/login" element={<Auth />} />
          <Route path="/profile" element={<Guard><Profile /></Guard>} />
          <Route path="/invitations" element={<Guard><Invitations /></Guard>} />
          <Route path="/client/:token" element={<ClientRoute />} />
          <Route path="/join/:token" element={<JoinRoute />} />
          <Route path="/" element={<Guard><Home /></Guard>} />
          <Route path="/audit/:tab?" element={<Guard needReview><Workspace /></Guard>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
    </AppProvider>
  );
}
