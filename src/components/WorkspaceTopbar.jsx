import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../store/AppContext.jsx';
import ThemeToggle from './ThemeToggle.jsx';

export default function WorkspaceTopbar() {
  const { user, logout } = useApp();
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);
  const nav = useNavigate();
  useEffect(() => {
    const close = (event) => { if (wrap.current && !wrap.current.contains(event.target)) setOpen(false); };
    const key = (event) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', key); };
  }, []);
  return <div className="workspace-topbar">
    <div className="workspace-topbar-spacer" />
    <div className="profile-menu-wrap" ref={wrap}>
      <button className="profile-menu-trigger" aria-expanded={open} onClick={() => setOpen(v => !v)}>
        <span className="profile-menu-avatar">{user?.avatar_data ? <img src={user.avatar_data} alt=""/> : (user?.name || 'U').slice(0,1).toUpperCase()}</span>
        <span className="profile-menu-name">{user?.name || 'Account'}</span><span className="profile-menu-chevron">⌄</span>
      </button>
      {open && <div className="profile-menu-dropdown">
        <button onClick={() => { setOpen(false); nav('/profile'); }}>Edit profile</button>
        <button onClick={() => { setOpen(false); nav('/invitations'); }}>Invitations</button>
        <button onClick={() => { setOpen(false); logout(); nav('/login'); }}>Sign out</button>
      </div>}
    </div>
    <ThemeToggle />
  </div>;
}
