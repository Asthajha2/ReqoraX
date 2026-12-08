import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider, useApp } from './store/AppContext.jsx';
import Auth from './pages/Auth.jsx';
import Home from './pages/Home.jsx';
import Workspace from './pages/Workspace.jsx';

function Guard({ needReview, children }) {
  const { ready, user, review } = useApp();
  if (!ready) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (needReview && !review) return <Navigate to="/" replace />;
  return children;
}
export default function App() {
  return (
    <AppProvider>
      <HashRouter future={{v7_startTransition:true,v7_relativeSplatPath:true}}>
        <Routes>
          <Route path="/login" element={<Auth />} />
          <Route path="/" element={<Guard><Home /></Guard>} />
          <Route path="/audit/:tab?" element={<Guard needReview><Workspace /></Guard>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
    </AppProvider>
  );
}
