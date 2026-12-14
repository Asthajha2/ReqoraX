import { useEffect, useRef, useState } from 'react';
import { useApp } from '../store/AppContext.jsx';
import { api, backendEnabled } from '../services/api.js';


function SharedTeamWorkspace({ reviewId }) {
  const { openReview } = useApp();
  const [space, setSpace] = useState(null);
  const [invitations, setInvitations] = useState([]);
  const [incoming, setIncoming] = useState([]);
  const [projects, setProjects] = useState([]);
  const [inviteFilter, setInviteFilter] = useState('all');
  const [email, setEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('Member');
  const [inviteUrl, setInviteUrl] = useState('');
  const [document, setDocument] = useState('');
  const [comment, setComment] = useState('');
  const [task, setTask] = useState('');
  const [assignee, setAssignee] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const editingRef = useRef(false);
  const load = async (quiet = false) => {
    try {
      const next = await api.team.get(reviewId);
      setSpace(next);
      if (!quiet) {
        const [received, mine] = await Promise.all([api.team.myInvitations(), api.team.projects()]);
        setIncoming(received); setProjects(mine);
        if (['Owner','Admin'].includes(next.my_role)) setInvitations(await api.team.invitations(reviewId));
      }
      if (!editingRef.current) setDocument(next.document);
    } catch (e) { if (!quiet) setNotice(e.message); }
  };
  useEffect(() => {
    load();
    const timer = window.setInterval(() => load(true), 3500);
    return () => window.clearInterval(timer);
  }, [reviewId]);
  const manageInvitation = async (item, action) => {
    try {
      if (action === 'revoke') await api.team.revokeInvitation(reviewId, item.id);
      if (action === 'resend') { const r = await api.team.resendInvitation(reviewId, item.id); setInviteUrl(`${window.location.origin}${window.location.pathname}#/join/${r.token}`); setNotice(`New invitation link generated for ${r.email}. Copy and share it.`); }
      const rows = await api.team.invitations(reviewId); setInvitations(rows);
    } catch (e) { setNotice(e.message); }
  };
  const invite = async () => {
    try {
      const result = await api.team.invite(reviewId, { email, role: inviteRole });
      const url = `${window.location.origin}${window.location.pathname}#/join/${result.token}`;
      setInviteUrl(url); setEmail(''); setNotice(`Invitation created for ${result.email}. Send them the link below.`); if (['Owner','Admin'].includes(space?.my_role)) setInvitations(await api.team.invitations(reviewId));
    } catch (e) { setNotice(e.message); }
  };
  const saveDocument = async () => {
    if (!space) return;
    setSaving(true); setNotice('');
    try {
      const result = await api.team.saveDocument(reviewId, { document, version: space.version });
      setSpace(old => ({ ...old, version: result.version, document: result.document }));
      editingRef.current = false;
      setNotice('Shared brief saved. Team members will receive the update shortly.');
    } catch (e) {
      setNotice(e.status === 409 ? 'Another member saved a newer version. Reload the shared brief before editing again.' : e.message);
      if (e.status === 409) await load(true);
    } finally { setSaving(false); }
  };
  const addComment = async () => {
    if (!comment.trim()) return;
    try { await api.team.comment(reviewId, { comment }); setComment(''); await load(true); }
    catch (e) { setNotice(e.message); }
  };
  const addTask = async () => {
    if (!task.trim()) return;
    try { await api.team.addTask(reviewId, { title: task, assignee }); setTask(''); setAssignee(''); await load(true); }
    catch (e) { setNotice(e.message); }
  };
  const taskStatus = async (id, status) => {
    try { await api.team.updateTask(reviewId, id, { status }); await load(true); }
    catch (e) { setNotice(e.message); }
  };
  if (!space) return <section><h3>Shared team workspace</h3><p className="note">{notice || 'Loading team workspace…'}</p></section>;
  const readOnly = space.my_role === 'Viewer';
  return <section className="shared-team">
    <p className="eyebrow">MULTI-MEMBER PROJECT SPACE</p>
    <h3>Shared team workspace</h3>
    <p className="note">One project, one shared brief, shared comments and tasks. Updates refresh automatically across signed-in team members.</p>
    <div className="team-invite">
      <h4>Invitations</h4>
      <p className="note">Manage invitations for this project. Links expire after 7 days. Email delivery is not configured.</p>
      <div className="row" style={{flexWrap:'wrap'}}><button onClick={()=>setInviteFilter('all')}>All</button><button onClick={()=>setInviteFilter('pending')}>Pending</button><button onClick={()=>setInviteFilter('accepted')}>Accepted</button><button onClick={()=>setInviteFilter('expired')}>Expired</button><button onClick={()=>setInviteFilter('revoked')}>Revoked</button></div>
      {(invitations.filter(x=>inviteFilter==='all'||x.status===inviteFilter)).map(x=><article className="card" key={x.id}>
        <div className="row" style={{justifyContent:'space-between',flexWrap:'wrap'}}><b>{x.email}</b><span className="tag">{x.status}</span></div><p className="note">{x.role} · Sent {new Date(x.created_at).toLocaleString()}</p>
        {space.my_role !== 'Member' && space.my_role !== 'Viewer' && x.status !== 'accepted' && x.status !== 'revoked' && <div className="row"><button onClick={()=>manageInvitation(x,'resend')}>Resend / New link</button><button onClick={()=>manageInvitation(x,'revoke')}>Revoke</button><button onClick={()=>navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}#/join/${x.token}`)}>Copy link</button></div>}
      </article>)}
      <h4>My invitations</h4>
      {incoming.length ? incoming.map(x=><article className="card" key={x.id}><b>{x.project}</b><p className="note">{x.role} · {x.status}</p>{x.status==='pending' && <button onClick={()=>window.location.assign(`${window.location.origin}${window.location.pathname}#/join/${x.token}`)}>Open invitation</button>}</article>) : <p className="note">No invitations found for your account email.</p>}
      <h4>My projects ({projects.length})</h4>
      {projects.map(x=><article className="card" key={x.review_id}><b>{x.title}</b><p className="note">{x.role} · {x.review_id===reviewId?'Current project':'Another project in your account'}</p>{x.review_id!==reviewId && <button onClick={async()=>{ const ok=await openReview(x.review_id); if(!ok) setNotice('Could not switch to this project from the current workspace.'); }}>Switch project</button>}</article>)}
    </div>
    <div className="team-members"><b>Members ({space.members.length})</b>{space.members.map(m => <span className="team-member" key={m.user_id}><i>{(m.name || '?').slice(0,1).toUpperCase()}</i><span>{m.name}<small>{m.role} · {m.email}</small></span></span>)}</div>
    {space.my_role !== 'Member' && space.my_role !== 'Viewer' && <div className="team-invite">
      <h4>Invite a member</h4><div className="two"><label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="teammate@example.com"/></label><label>Role<select value={inviteRole} onChange={e=>setInviteRole(e.target.value)}><option>Member</option><option>Admin</option><option>Viewer</option></select></label></div>
      <button onClick={invite} disabled={!email.includes('@')}>Create invitation link</button>
      {inviteUrl && <div className="row"><input readOnly value={inviteUrl}/><button onClick={()=>navigator.clipboard.writeText(inviteUrl)}>Copy</button></div>}
      <p className="note">Invitee must create an account or sign in with this exact email before accepting. Email delivery is not configured; share the generated link yourself.</p>
    </div>}
    <div className="team-editor">
      <div className="row" style={{justifyContent:'space-between',alignItems:'center'}}><h4>Shared project brief</h4><small>Version {space.version} · {readOnly ? 'View only' : 'Editable'}</small></div>
      <textarea value={document} onChange={e=>{ editingRef.current = true; setDocument(e.target.value); }} readOnly={readOnly} maxLength={30000} rows={8} aria-label="Shared project brief"/>
      {!readOnly && <button className="p" onClick={saveDocument} disabled={saving || document === space.document}>{saving ? 'Saving…' : 'Save shared changes'}</button>}
      <p className="note">Changes are checked against the latest saved version to prevent silent overwrites. Refresh is automatic every 3.5 seconds.</p>
    </div>
    <div className="team-comments"><h4>Team comments</h4><textarea value={comment} onChange={e=>setComment(e.target.value)} placeholder="Discuss a requirement or leave an update…" rows={3} maxLength={2000} disabled={readOnly}/><button onClick={addComment} disabled={readOnly || !comment.trim()}>Post comment</button>
      {(space.comments || []).slice().reverse().map(c=><article className="card" key={c.id || c.created_at}><b>{c.author}</b><small>{c.created_at ? new Date(c.created_at).toLocaleString() : ''}</small><p>{c.comment}</p></article>)}
    </div>
    <div className="team-tasks"><h4>Shared task board</h4><div className="two"><label>Task<input value={task} onChange={e=>setTask(e.target.value)} placeholder="e.g. Validate payment flow" disabled={readOnly}/></label><label>Assign to<input value={assignee} onChange={e=>setAssignee(e.target.value)} placeholder="Member name or email" disabled={readOnly}/></label></div><button onClick={addTask} disabled={readOnly || !task.trim()}>Add task</button>
      {(space.tasks || []).map(t=><article className="card" key={t.id}><b>{t.task}</b><p className="note">Assigned to: {t.member || 'Unassigned'}</p><select value={t.status || 'To do'} disabled={readOnly} onChange={e=>taskStatus(t.id,e.target.value)}><option>To do</option><option>In progress</option><option>Blocked</option><option>Done</option></select></article>)}
    </div>
    {notice && <p role="status" className="note">{notice}</p>}
  </section>;
}

export function JoinTeam({ inviteToken }) {
  const [message, setMessage] = useState('Checking invitation…');
  const [done, setDone] = useState(false);
  useEffect(() => {
    api.team.accept(inviteToken).then(r => { setDone(true); setMessage(`You joined the project as ${r.role}. Open Collaboration from your project workspace.`); })
      .catch(e => setMessage(e.message));
  }, [inviteToken]);
  return <main className="land"><header className="lh"><strong className="brand">ReqoraX</strong><span className="tag">Team invitation</span></header><section><h1>{done ? 'Welcome to the team' : 'Join project workspace'}</h1><p>{message}</p>{!done && <p className="note">Sign in with the email address the invitation was created for, then reopen this link.</p>}<a href="#/">Go to ReqoraX</a></section></main>;
}

const appUrl = (path) => `${window.location.origin}${window.location.pathname}#${path}`;
export function CollaborationHub() {
  const { review } = useApp();
  const [section, setSection] = useState('client');
  const [data, setData] = useState(null), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [member, setMember] = useState(''), [task, setTask] = useState('');
  const [role, setRole] = useState('Reviewer');
  const [intakeMessage, setIntakeMessage] = useState('');
  const load = async () => {
    if (!review?.serverId || !backendEnabled) return;
    try { setData(await api.collaboration.owner(review.serverId)); } catch (e) { setError(e.message); }
  };
  useEffect(() => { load(); }, [review?.serverId]);
  const create = async () => {
    setBusy(true); setError('');
    try { setData(await api.collaboration.create(review.serverId)); } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const addTask = async () => {
    if (!member.trim() || !task.trim() || !data) return;
    const assignments = [...(data.assignments || []), { id: crypto.randomUUID(), member: member.trim(), role, task: task.trim(), status: 'To do' }];
    try { await api.collaboration.update(review.serverId, { assignments }); setData({ ...data, assignments }); setMember(''); setTask(''); }
    catch (e) { setError(e.message); }
  };
  const changeStatus = async (id, status) => {
    const assignments = data.assignments.map(x => x.id === id ? { ...x, status } : x);
    try { await api.collaboration.update(review.serverId, { assignments }); setData({ ...data, assignments }); } catch (e) { setError(e.message); }
  };
  const copy = async (text) => { try { await navigator.clipboard.writeText(text); } catch { setError('Clipboard unavailable. Copy the link manually.'); } };
  const intakeUrl = data ? `${apiBase()}/api/v1/intake/${data.intake_token}` : '';
  function apiBase() { return (import.meta.env.VITE_API_URL || window.location.origin).replace(/\/$/, ''); }
  const sendIntake = async () => {
    if (!intakeMessage.trim()) return;
    try { await api.collaboration.intake(data.intake_token, { message: intakeMessage, sender: 'Workspace user', channel: 'workspace' }); setIntakeMessage(''); await load(); }
    catch (e) { setError(e.message); }
  };
  if (!review?.serverId) return <section><h3>Save this audit first</h3><p className="note">Collaboration tools become available after the audit is saved to your account.</p></section>;
  if (!backendEnabled) return <section><h3>Backend connection required</h3><p className="note">Enable the FastAPI backend to create secure share links and sync collaboration data.</p></section>;
  return <div className="collab">
    <p className="eyebrow">Round 3 · Collaboration</p><h2>Client & team workspace</h2>
    <p className="note">Share a review, collect client decisions, coordinate tasks and receive project messages.</p>
    <nav className="collab-nav" aria-label="Collaboration navigation">{[['client','Client portal'],['team','Team & invitations'],['work','Tasks & brief'],['messages','Messages']].map(([key,label])=><button key={key} className={section===key?'p':''} onClick={()=>setSection(key)}>{label}</button>)}</nav>
    {error && <p role="alert" className="note" style={{color:'var(--ms)'}}>{error}</p>}
    {!data ? <section><h3>Set up collaboration</h3><p className="note">Create a private tokenized client link and an intake endpoint for this saved review.</p><button className="p" disabled={busy} onClick={create}>{busy ? 'Creating…' : 'Create collaboration space'}</button></section> : <>
      {section === "client" && <section><h3>01 · Client collaboration portal</h3><p className="note">Anyone with this unique link can view the source and findings, leave feedback, and approve or request changes. Do not share confidential data unless authorized.</p>
        <div className="row"><input readOnly value={appUrl(`/client/${data.share_token}`)} aria-label="Client review link"/><button onClick={()=>copy(appUrl(`/client/${data.share_token}`))}>Copy link</button></div>
        <p className="note">Client approval: <b>{data.approval?.decision || 'Pending'}</b></p>
        {(data.comments || []).slice(-5).map((c,i)=><p className="note" key={i}><b>{c.author}</b>: {c.comment}</p>)}
      </section>}
      {section === "work" && <section><h3>02 · Team workspace</h3><p className="note">Assign work to team members and track its status. Changes are saved to the backend.</p>
        <div className="two"><label>Member name<input value={member} onChange={e=>setMember(e.target.value)} placeholder="Team member"/></label><label>Role<select value={role} onChange={e=>setRole(e.target.value)}><option>Reviewer</option><option>Project lead</option><option>Developer</option><option>Designer</option><option>QA</option></select></label></div>
        <label>Task<input value={task} onChange={e=>setTask(e.target.value)} placeholder="e.g. Verify payment requirements"/></label>
        <button onClick={addTask}>Assign task</button>
        {(data.assignments || []).map(x=><div className="card" key={x.id}><b>{x.task}</b><p className="note">{x.member} · {x.role}</p><select value={x.status} onChange={e=>changeStatus(x.id,e.target.value)}><option>To do</option><option>In progress</option><option>Blocked</option><option>Done</option></select></div>)}
      </section>}
      {section === "messages" && <section><h3>03 · Email & WhatsApp intake</h3><p className="note">Use this secure intake endpoint to submit messages into this review’s inbox. Connect an email/WhatsApp provider webhook to this endpoint for automated ingestion; provider credentials are not bundled.</p>
        <div className="row"><input readOnly value={intakeUrl}/><button onClick={()=>copy(intakeUrl)}>Copy endpoint</button></div>
        <textarea value={intakeMessage} onChange={e=>setIntakeMessage(e.target.value)} placeholder="Paste an incoming client email or WhatsApp reply…"/>
        <button onClick={sendIntake}>Add message to intake inbox</button>
        <h3 style={{marginTop:16}}>Received messages ({(data.inbox || []).length})</h3>
        {(data.inbox || []).slice().reverse().map((m,i)=><div className="card" key={i}><small>{m.channel} · {new Date(m.created_at).toLocaleString()}</small><p>{m.message}</p></div>)}
      </section>}
      {section === "team" && <SharedTeamWorkspace reviewId={review.serverId} />}
    </>}
  </div>;
}

export function ClientPortal({ token }) {
  const [data, setData] = useState(null), [comment, setComment] = useState(''), [author, setAuthor] = useState('Client'), [status, setStatus] = useState('');
  useEffect(()=>{ api.collaboration.publicGet(token).then(setData).catch(e=>setStatus(e.message)); },[token]);
  const submit = async (decision='') => {
    try { const r=await api.collaboration.feedback(token,{comment,author,decision}); setData({...data,comments:r.comments,approval:r.approval}); setComment(''); setStatus('Your response has been submitted.'); }
    catch(e){setStatus(e.message);}
  };
  if (!data) return <div className="land"><BrandFallback/><p>{status || 'Loading shared review…'}</p></div>;
  return <div className="land client-portal"><BrandFallback/><p className="eyebrow">Secure client review</p><h1>{data.title}</h1>
    <section><h3>Original request</h3><div className="orig">{data.source}</div></section>
    <section><h3>Requirements review</h3>{(data.items || []).map((x,i)=><div className="card" key={x.id || i}><b>{x.label}</b><p>{x.text}</p>{x.quote && <small>Evidence: “{x.quote}”</small>}</div>)}</section>
    <section><h3>Client feedback & approval</h3><label>Your name<input value={author} onChange={e=>setAuthor(e.target.value)} maxLength={80}/></label><label>Comment<textarea value={comment} onChange={e=>setComment(e.target.value)} maxLength={2000} placeholder="Add clarification or request a change…"/></label>
      <div className="row"><button onClick={()=>submit()}>Send comment</button><button className="p" onClick={()=>submit('approved')}>Approve brief</button><button onClick={()=>submit('changes_requested')}>Request changes</button></div>
      <p role="status" className="note">{status}</p><p className="note">Current decision: <b>{data.approval?.decision || 'Pending'}</b></p>
      {(data.comments || []).map((c,i)=><div className="card" key={i}><b>{c.author}</b><p>{c.comment}</p></div>)}
    </section>
  </div>;
}
function BrandFallback(){ return <header className="lh"><strong className="brand">ReqoraX</strong><span className="tag">Evidence-first requirements audit</span></header>; }
