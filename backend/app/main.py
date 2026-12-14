from fastapi import FastAPI, Depends, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import select, or_
from datetime import datetime, timezone, timedelta
import secrets
from .config import settings
from .database import Base, engine, get_db, SessionLocal
from .models import User, Review, AuditEvent, Requirement, RequirementEvent, Collaboration, TeamMember, TeamInvitation
from .schemas import SignupIn, LoginIn, AuthOut, UserOut, AnalyseIn, ReconcileIn, ReviewSaveIn
from .security import hash_password, verify_password, create_access_token
from .dependencies import current_user
from .engine import analyse, reconcile

if settings.database_url.startswith("sqlite"):
    Base.metadata.create_all(bind=engine)

def seed_judge_account():
    if not settings.demo_email or not settings.demo_password:
        return
    db = SessionLocal()
    try:
        user = db.scalar(select(User).where(User.email == settings.demo_email))
        if user is None:
            user = User(name="ReqoraX Judge", email=settings.demo_email, password_hash=hash_password(settings.demo_password))
            db.add(user); db.flush()
        if db.scalar(select(Review.id).where(Review.owner_id == user.id).limit(1)) is None:
            examples = [
                ("E-commerce platform brief", "Build a modern e-commerce website with user login, product catalogue, shopping cart and online payments. It should be mobile friendly and delivered ASAP."),
                ("Healthcare appointment portal", "We need a healthcare website where patients can book doctor appointments, view appointment history and receive email notifications. It should be secure and easy to use."),
                ("EdTech learning dashboard", "Create an online learning platform for students with course pages, video lessons, quizzes and a teacher dashboard. The design should look modern. Launch within 8 weeks.")
            ]
            for title, source in examples:
                review = analyse(source)
                row = Review(owner_id=user.id, title=title, source_text=source,
                             snapshot={"review": review, "outs": {"brief":"", "chk":"", "qs":""}, "dirty": {}, "draft": source, "replyDraft": ""})
                db.add(row); db.flush(); review["serverId"] = row.id; row.snapshot["review"] = review
                sync_requirements(db, row, review)
                db.add(AuditEvent(owner_id=user.id, review_id=row.id, event_type="demo_seeded", detail={"sample": True}))
        db.commit()
    finally:
        db.close()

app = FastAPI(title="ReqoraX API", version="1.0.0", description="Evidence-first project brief intelligence API")
app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origin_list, allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

def sync_requirements(db: Session, review_row: Review, review_data: dict):
    """Maintain queryable requirement rows and append a change event when a finding changes."""
    existing = {r.client_item_id: r for r in db.scalars(select(Requirement).where(Requirement.review_id == review_row.id)).all()}
    for item in review_data.get("items", []):
        client_id = str(item.get("id", item.get("rid", "")))
        if not client_id: continue
        payload = dict(item)
        values = {"label": str(item.get("label", "Unclear")), "text": str(item.get("text", "")),
                  "quote": item.get("quote"), "category": str(item.get("cat", "feature")),
                  "priority": str(item.get("prio", "Low")), "source": str(item.get("source", "request")),
                  "dismissed": bool(item.get("dismissed", False)), "payload": payload}
        row = existing.get(client_id)
        if row is None:
            row = Requirement(review_id=review_row.id, client_item_id=client_id, **values)
            db.add(row); db.flush()
            db.add(RequirementEvent(requirement_id=row.id, event_type="created", after_value=values))
        else:
            before = {k: getattr(row, k) for k in values if k != "payload"}
            changed = any(before.get(k) != values.get(k) for k in before)
            payload_changed = row.payload != payload
            if changed or payload_changed:
                db.add(RequirementEvent(requirement_id=row.id, event_type="updated", before_value=before, after_value=values))
                for key, value in values.items(): setattr(row, key, value)

seed_judge_account()

@app.get("/health")
def health(): return {"status":"ok","service":"reqorax-api"}

@app.post("/api/v1/auth/signup", response_model=AuthOut, status_code=201)
def signup(data: SignupIn, db: Session = Depends(get_db)):
    email=data.email.lower().strip()
    if db.scalar(select(User).where(User.email==email)): raise HTTPException(409,"An account with this email already exists.")
    user=User(name=data.name.strip(),email=email,password_hash=hash_password(data.password)); db.add(user); db.commit(); db.refresh(user)
    return {"token":create_access_token(user.id),"user":user}

@app.post("/api/v1/auth/login", response_model=AuthOut)
def login(data: LoginIn, db: Session = Depends(get_db)):
    user=db.scalar(select(User).where(User.email==data.email.lower().strip()))
    if not user or not verify_password(data.password,user.password_hash): raise HTTPException(401,"Incorrect email or password.")
    return {"token":create_access_token(user.id),"user":user}

@app.get("/api/v1/auth/me")
def me(user: User = Depends(current_user)): return {"user":UserOut.model_validate(user).model_dump()}

@app.put("/api/v1/auth/profile")
def update_profile(data: dict, user: User = Depends(current_user), db: Session = Depends(get_db)):
    name = str(data.get("name", user.name)).strip()
    email = str(data.get("email", user.email)).strip().lower()
    position = str(data.get("position", user.position or "")).strip()
    bio = str(data.get("bio", user.bio or "")).strip()
    avatar = data.get("avatar_data", user.avatar_data)
    if not name or len(name) > 120: raise HTTPException(422, "Name must be between 1 and 120 characters.")
    if len(email) > 255 or "@" not in email: raise HTTPException(422, "Enter a valid email address.")
    if len(position) > 120 or len(bio) > 600: raise HTTPException(422, "Position or bio is too long.")
    if avatar is not None and (not isinstance(avatar, str) or not avatar.startswith("data:image/") or len(avatar) > 2_800_000):
        raise HTTPException(422, "Profile picture must be an image under 2 MB.")
    existing = db.scalar(select(User).where(User.email == email, User.id != user.id))
    if existing: raise HTTPException(409, "That email is already used by another account.")
    user.name, user.email, user.position, user.bio, user.avatar_data = name, email, position, bio, avatar
    db.commit(); db.refresh(user)
    return {"user": UserOut.model_validate(user).model_dump()}

@app.put("/api/v1/auth/pin")
def set_profile_pin(data: dict, user: User = Depends(current_user), db: Session = Depends(get_db)):
    pin = str(data.get("pin", ""))
    if data.get("enabled") is False:
        user.pin_hash = None
    else:
        if not pin.isdigit() or len(pin) not in (4, 5, 6): raise HTTPException(422, "PIN must contain 4 to 6 digits.")
        user.pin_hash = hash_password(pin)
    db.commit(); db.refresh(user)
    return {"pin_enabled": bool(user.pin_hash)}

@app.post("/api/v1/auth/pin/verify")
def verify_profile_pin(data: dict, user: User = Depends(current_user)):
    pin = str(data.get("pin", ""))
    if not user.pin_hash or not verify_password(pin, user.pin_hash): raise HTTPException(401, "Incorrect PIN.")
    return {"verified": True}

@app.post("/api/v1/analyse")
def analyse_request(data: AnalyseIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    review=analyse(data.text)
    # Persist a draft immediately so Reply Reconciler can call the backend before the user presses Save.
    snapshot={"review":review,"outs":{"brief":"","chk":"","qs":""},"dirty":{},"draft":data.text,"replyDraft":""}
    row=Review(owner_id=user.id,title=data.text[:70] or "Untitled review",source_text=data.text,snapshot=snapshot)
    db.add(row); db.flush(); review["serverId"]=row.id; snapshot["review"]=review; row.snapshot=snapshot
    sync_requirements(db, row, review)
    db.add(AuditEvent(owner_id=user.id,review_id=row.id,event_type="analyse",detail={"mode":review["mode"],"item_count":len(review["items"])})); db.commit()
    return {"review":review}

@app.post("/api/v1/reviews", status_code=201)
def create_review(data: ReviewSaveIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    snap=data.model_dump(); rev=snap["review"]; source=rev.get("text","")
    if not source: raise HTTPException(422,"Review must include the original client message.")
    row=Review(owner_id=user.id,title=(source[:70] or "Untitled review"),source_text=source,snapshot=snap)
    db.add(row); db.flush(); sync_requirements(db, row, rev)
    db.add(AuditEvent(owner_id=user.id,review_id=row.id,event_type="review_created",detail={"items":len(rev.get("items",[]))})); db.commit()
    return {"id":row.id}
  
@app.get("/api/v1/reviews")
def list_reviews(user: User = Depends(current_user), db: Session = Depends(get_db)):
    team_access_exists = (
        select(TeamMember.id)
        .where(
            TeamMember.review_id == Review.id,
            TeamMember.user_id == user.id
        )
        .correlate(Review)
        .exists()
    )

    rows = db.scalars(
        select(Review)
        .where(
            or_(
                Review.owner_id == user.id,
                team_access_exists
            )
        )
        .order_by(Review.updated_at.desc())
    ).all()

    return [
        {
            "id": r.id,
            "title": r.title,
            "created_at": r.created_at.isoformat(),
            "updated_at": r.updated_at.isoformat(),
            "shared": r.owner_id != user.id
        }
        for r in rows
    ]

@app.get("/api/v1/reviews/{review_id}")
def get_review(review_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    row, _role = team_access(db, review_id, user)
    result=dict(row.snapshot); result["review"]=dict(result["review"]); result["review"]["serverId"]=row.id
    return result

@app.put("/api/v1/reviews/{review_id}")
def update_review(review_id: str, data: ReviewSaveIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    row, role = team_access(db, review_id, user)
    if role == "Viewer": raise HTTPException(403, "Viewer access is read-only.")
    snap=data.model_dump(); source=snap["review"].get("text","")
    if source != row.source_text:
        # Original evidence is immutable; new client messages must create a new audit.
        raise HTTPException(409,"Original source message is immutable. Start a new audit for a different client message.")
    row.snapshot=snap; row.title=source[:70] or row.title
    sync_requirements(db, row, snap["review"])
    db.add(AuditEvent(owner_id=user.id,review_id=row.id,event_type="review_updated",detail={"items":len(snap["review"].get("items",[]))})); db.commit()
    return {"id":row.id}

@app.get("/api/v1/reviews/{review_id}/requirements")
def list_requirements(review_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    row, _role = team_access(db, review_id, user)
    items=db.scalars(select(Requirement).where(Requirement.review_id==review_id).order_by(Requirement.created_at.asc())).all()
    return [{"id":x.id,"client_item_id":x.client_item_id,"label":x.label,"text":x.text,"quote":x.quote,
             "category":x.category,"priority":x.priority,"source":x.source,"dismissed":x.dismissed,
             "created_at":x.created_at.isoformat(),"updated_at":x.updated_at.isoformat()} for x in items]

@app.get("/api/v1/reviews/{review_id}/history")
def review_history(review_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    row, _role = team_access(db, review_id, user)
    events=db.scalars(select(AuditEvent).where(AuditEvent.review_id==review_id).order_by(AuditEvent.created_at.asc())).all()
    return [{"id":x.id,"event_type":x.event_type,"detail":x.detail,"created_at":x.created_at.isoformat()} for x in events]

@app.delete("/api/v1/reviews/{review_id}", status_code=204)
def delete_review(review_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    row=db.scalar(select(Review).where(Review.id==review_id,Review.owner_id==user.id))
    if not row: raise HTTPException(404,"Review not found.")
    db.add(AuditEvent(owner_id=user.id,review_id=row.id,event_type="review_deleted",detail={})); db.delete(row); db.commit(); return Response(status_code=204)

@app.post("/api/v1/reviews/{review_id}/reconcile")
def reconcile_review(review_id: str, data: ReconcileIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    row, role = team_access(db, review_id, user)
    if role == "Viewer": raise HTTPException(403, "Viewer access is read-only.")
    snapshot=dict(row.snapshot); snapshot["review"]=reconcile(snapshot["review"],data.reply); row.snapshot=snapshot
    sync_requirements(db, row, snapshot["review"])
    db.add(AuditEvent(owner_id=user.id,review_id=row.id,event_type="reply_reconciled",detail={"reply_length":len(data.reply)})); db.commit()
    result=dict(snapshot["review"]); result["serverId"]=row.id
    return {"review":result}


def get_or_create_collaboration(db: Session, review: Review):
    collab = db.scalar(select(Collaboration).where(Collaboration.review_id == review.id))
    if collab is None:
        collab = Collaboration(review_id=review.id, share_token=secrets.token_urlsafe(24),
                               intake_token=secrets.token_urlsafe(24), comments=[], assignments=[], approval={}, inbox=[])
        db.add(collab); db.flush()
    return collab

@app.post("/api/v1/reviews/{review_id}/collaboration")
def create_collaboration(review_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    row, _role = team_access(db, review_id, user)
    c = get_or_create_collaboration(db, row); db.commit()
    return {"share_token": c.share_token, "intake_token": c.intake_token,
            "comments": c.comments or [], "assignments": c.assignments or [], "approval": c.approval or {},
            "inbox": c.inbox or []}

@app.get("/api/v1/reviews/{review_id}/collaboration")
def get_collaboration(review_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    row, _role = team_access(db, review_id, user)
    c = get_or_create_collaboration(db, row); db.commit()
    return {"share_token": c.share_token, "intake_token": c.intake_token,
            "comments": c.comments or [], "assignments": c.assignments or [], "approval": c.approval or {},
            "inbox": c.inbox or []}

@app.put("/api/v1/reviews/{review_id}/collaboration")
def update_collaboration(review_id: str, data: dict, user: User = Depends(current_user), db: Session = Depends(get_db)):
    row, role = team_access(db, review_id, user)
    if role == "Viewer": raise HTTPException(403, "Viewer access is read-only.")
    c = get_or_create_collaboration(db, row)
    c.assignments = data.get("assignments", c.assignments or [])
    db.commit()
    return {"assignments": c.assignments}

@app.get("/api/v1/collaboration/{share_token}")
def public_collaboration(share_token: str, db: Session = Depends(get_db)):
    c = db.scalar(select(Collaboration).where(Collaboration.share_token == share_token))
    if not c: raise HTTPException(404, "This review link is invalid or has expired.")
    row = db.get(Review, c.review_id)
    if not row: raise HTTPException(404, "Review not found.")
    snap = row.snapshot or {}; review = snap.get("review", {})
    return {"title": row.title, "source": row.source_text,
            "items": review.get("items", []), "comments": c.comments or [],
            "approval": c.approval or {}}

@app.post("/api/v1/collaboration/{share_token}/feedback")
def public_feedback(share_token: str, data: dict, db: Session = Depends(get_db)):
    c = db.scalar(select(Collaboration).where(Collaboration.share_token == share_token))
    if not c: raise HTTPException(404, "This review link is invalid or has expired.")
    text = str(data.get("comment", "")).strip()
    if len(text) > 2000: raise HTTPException(422, "Comment must be 2,000 characters or fewer.")
    if text:
        comments = list(c.comments or [])
        comments.append({"comment": text, "author": str(data.get("author", "Client"))[:80],
                         "created_at": datetime.now(timezone.utc).isoformat()})
        c.comments = comments[-100:]
    decision = str(data.get("decision", "")).lower()
    if decision in ("approved", "changes_requested"):
        c.approval = {"decision": decision, "note": text, "updated_at": datetime.now(timezone.utc).isoformat()}
    db.commit()
    return {"ok": True, "comments": c.comments, "approval": c.approval}

@app.post("/api/v1/intake/{intake_token}")
def receive_intake(intake_token: str, data: dict, db: Session = Depends(get_db)):
    c = db.scalar(select(Collaboration).where(Collaboration.intake_token == intake_token))
    if not c: raise HTTPException(404, "Intake address not found.")
    message = str(data.get("message", "")).strip()
    if not message: raise HTTPException(422, "Message is required.")
    if len(message) > 10000: raise HTTPException(422, "Message must be 10,000 characters or fewer.")
    inbox = list(c.inbox or [])
    inbox.append({"message": message, "sender": str(data.get("sender", "External contact"))[:120],
                  "channel": str(data.get("channel", "web"))[:30],
                  "created_at": datetime.now(timezone.utc).isoformat()})
    c.inbox = inbox[-200:]; db.commit()
    return {"ok": True, "received": True}


# --- Shared team workspace -------------------------------------------------
def team_access(db: Session, review_id: str, user: User):
    review = db.get(Review, review_id)
    if not review:
        raise HTTPException(404, "Project not found.")
    if review.owner_id == user.id:
        return review, "Owner"
    member = db.scalar(select(TeamMember).where(TeamMember.review_id == review_id, TeamMember.user_id == user.id))
    if not member:
        raise HTTPException(403, "You are not a member of this project.")
    return review, member.role

def team_payload(db: Session, review: Review, user: User):
    c = get_or_create_collaboration(db, review)
    members = []
    owner = db.get(User, review.owner_id)
    if owner:
        members.append({"user_id": owner.id, "name": owner.name, "email": owner.email, "role": "Owner"})
    for m in db.scalars(select(TeamMember).where(TeamMember.review_id == review.id)).all():
        u = db.get(User, m.user_id)
        if u:
            members.append({"user_id": u.id, "name": u.name, "email": u.email, "role": m.role})
    snap = review.snapshot or {}
    return {"review_id": review.id, "title": review.title, "document": snap.get("shared_document", review.source_text),
            "version": int(snap.get("shared_version", 1)), "members": members,
            "comments": c.comments or [], "tasks": c.assignments or [], "activity": (snap.get("team_activity") or [])[-50:],
            "my_role": "Owner" if review.owner_id == user.id else db.scalar(select(TeamMember.role).where(TeamMember.review_id == review.id, TeamMember.user_id == user.id))}

@app.post("/api/v1/reviews/{review_id}/team/invitations")
def invite_team_member(review_id: str, data: dict, user: User = Depends(current_user), db: Session = Depends(get_db)):
    review, role = team_access(db, review_id, user)
    if role not in ("Owner", "Admin"):
        raise HTTPException(403, "Only the owner or an admin can invite members.")
    email = str(data.get("email", "")).strip().lower()
    member_role = str(data.get("role", "Member"))
    if "@" not in email or len(email) > 255:
        raise HTTPException(422, "Enter a valid email address.")
    if member_role not in ("Admin", "Member", "Viewer"):
        raise HTTPException(422, "Invalid team role.")
    existing_user = db.scalar(select(User).where(User.email == email))
    if existing_user and (review.owner_id == existing_user.id or db.scalar(select(TeamMember.id).where(TeamMember.review_id == review_id, TeamMember.user_id == existing_user.id))):
        raise HTTPException(409, "This person is already a project member.")
    # Retire older outstanding invitations for this address/project before issuing a new one.
    for old in db.scalars(select(TeamInvitation).where(TeamInvitation.review_id == review_id, TeamInvitation.email == email, TeamInvitation.accepted_at.is_(None), TeamInvitation.revoked_at.is_(None))).all():
        old.revoked_at = datetime.now(timezone.utc)
    invitation = TeamInvitation(review_id=review_id, email=email, role=member_role, token=secrets.token_urlsafe(32), invited_by=user.id, expires_at=datetime.now(timezone.utc) + timedelta(days=7))
    db.add(invitation); db.commit()
    return {"token": invitation.token, "email": email, "role": member_role, "status": "pending"}

@app.post("/api/v1/team/invitations/{invite_token}/accept")
def accept_team_invitation(invite_token: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    inv = db.scalar(select(TeamInvitation).where(TeamInvitation.token == invite_token))
    if not inv:
        raise HTTPException(404, "Invitation link is invalid.")
    if inv.email.lower() != user.email.lower():
        raise HTTPException(403, "Sign in with the email address this invitation was sent to.")
    now = datetime.now(timezone.utc)
    if inv.revoked_at is not None:
        raise HTTPException(410, "This invitation has been revoked.")
    if inv.expires_at and inv.expires_at.replace(tzinfo=timezone.utc) < now:
        raise HTTPException(410, "This invitation has expired. Ask the project admin for a new link.")
    if inv.accepted_at is None:
        existing = db.scalar(select(TeamMember).where(TeamMember.review_id == inv.review_id, TeamMember.user_id == user.id))
        if not existing:
            db.add(TeamMember(review_id=inv.review_id, user_id=user.id, role=inv.role))
        inv.accepted_at = datetime.now(timezone.utc)
        db.commit()
    return {"review_id": inv.review_id, "role": inv.role, "accepted": True}

@app.get("/api/v1/reviews/{review_id}/team/invitations")
def list_project_invitations(review_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    _review, role = team_access(db, review_id, user)
    if role not in ("Owner", "Admin"):
        raise HTTPException(403, "Only the owner or an admin can view project invitations.")
    rows = db.scalars(select(TeamInvitation).where(TeamInvitation.review_id == review_id).order_by(TeamInvitation.created_at.desc())).all()
    now = datetime.now(timezone.utc)
    return [{"id": x.id, "email": x.email, "role": x.role, "token": x.token, "created_at": x.created_at.isoformat(),
             "expires_at": x.expires_at.isoformat() if x.expires_at else None,
             "status": "accepted" if x.accepted_at else "revoked" if x.revoked_at else "expired" if x.expires_at and x.expires_at.replace(tzinfo=timezone.utc) < now else "pending"} for x in rows]

@app.get("/api/v1/team/invitations/inbox")
def my_invitations(user: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(TeamInvitation).where(TeamInvitation.email == user.email.lower()).order_by(TeamInvitation.created_at.desc())).all()
    now = datetime.now(timezone.utc); result = []
    for x in rows:
        review = db.get(Review, x.review_id)
        status = "accepted" if x.accepted_at else "revoked" if x.revoked_at else "expired" if x.expires_at and x.expires_at.replace(tzinfo=timezone.utc) < now else "pending"
        result.append({"id": x.id, "review_id": x.review_id, "project": review.title if review else "Project", "role": x.role, "token": x.token, "status": status, "created_at": x.created_at.isoformat()})
    return result

@app.get("/api/v1/team/projects")
def my_team_projects(user: User = Depends(current_user), db: Session = Depends(get_db)):
    owned = db.scalars(select(Review).where(Review.owner_id == user.id)).all()
    memberships = db.scalars(select(TeamMember).where(TeamMember.user_id == user.id)).all()
    found = {r.id: {"review_id": r.id, "title": r.title, "role": "Owner"} for r in owned}
    for m in memberships:
        r = db.get(Review, m.review_id)
        if r: found[r.id] = {"review_id": r.id, "title": r.title, "role": m.role}
    return list(found.values())

@app.post("/api/v1/reviews/{review_id}/team/invitations/{invitation_id}/revoke")
def revoke_team_invitation(review_id: str, invitation_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    _review, role = team_access(db, review_id, user)
    if role not in ("Owner", "Admin"): raise HTTPException(403, "Only the owner or an admin can revoke invitations.")
    inv = db.scalar(select(TeamInvitation).where(TeamInvitation.id == invitation_id, TeamInvitation.review_id == review_id))
    if not inv: raise HTTPException(404, "Invitation not found.")
    if inv.accepted_at: raise HTTPException(409, "Accepted invitations cannot be revoked.")
    inv.revoked_at = datetime.now(timezone.utc); db.commit()
    return {"revoked": True}

@app.post("/api/v1/reviews/{review_id}/team/invitations/{invitation_id}/resend")
def resend_team_invitation(review_id: str, invitation_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    _review, role = team_access(db, review_id, user)
    if role not in ("Owner", "Admin"): raise HTTPException(403, "Only the owner or an admin can resend invitations.")
    inv = db.scalar(select(TeamInvitation).where(TeamInvitation.id == invitation_id, TeamInvitation.review_id == review_id))
    if not inv: raise HTTPException(404, "Invitation not found.")
    if inv.accepted_at: raise HTTPException(409, "This invitation has already been accepted.")
    if inv.revoked_at: raise HTTPException(409, "Revoke status cannot be resent; create a new invitation.")
    inv.token = secrets.token_urlsafe(32); inv.expires_at = datetime.now(timezone.utc) + timedelta(days=7); inv.created_at = datetime.now(timezone.utc)
    db.commit()
    return {"token": inv.token, "email": inv.email, "status": "pending"}

@app.get("/api/v1/reviews/{review_id}/team")
def get_team_workspace(review_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    review, _ = team_access(db, review_id, user)
    payload = team_payload(db, review, user); db.commit()
    return payload

@app.put("/api/v1/reviews/{review_id}/team/document")
def update_team_document(review_id: str, data: dict, user: User = Depends(current_user), db: Session = Depends(get_db)):
    review, role = team_access(db, review_id, user)
    if role == "Viewer":
        raise HTTPException(403, "Viewer access is read-only.")
    document = str(data.get("document", ""))
    if len(document) > 30000:
        raise HTTPException(422, "Shared brief is limited to 30,000 characters.")
    snap = dict(review.snapshot or {})
    current_version = int(snap.get("shared_version", 1))
    expected = int(data.get("version", current_version))
    if expected != current_version:
        raise HTTPException(409, "This brief changed in another session. Refresh the workspace before saving.")
    snap["shared_document"] = document
    snap["shared_version"] = current_version + 1
    activity = list(snap.get("team_activity") or [])
    activity.append({"type": "document_updated", "by": user.name, "at": datetime.now(timezone.utc).isoformat()})
    snap["team_activity"] = activity[-100:]
    review.snapshot = snap; review.updated_at = datetime.now(timezone.utc)
    db.commit()
    return {"document": document, "version": current_version + 1, "saved": True}

@app.post("/api/v1/reviews/{review_id}/team/comments")
def add_team_comment(review_id: str, data: dict, user: User = Depends(current_user), db: Session = Depends(get_db)):
    review, _ = team_access(db, review_id, user)
    text = str(data.get("comment", "")).strip()
    if not text or len(text) > 2000:
        raise HTTPException(422, "Comment must contain 1–2,000 characters.")
    c = get_or_create_collaboration(db, review)
    comments = list(c.comments or [])
    comments.append({"id": secrets.token_hex(12), "author": user.name, "user_id": user.id, "comment": text, "created_at": datetime.now(timezone.utc).isoformat()})
    c.comments = comments[-300:]
    db.commit()
    return {"comments": c.comments}

@app.post("/api/v1/reviews/{review_id}/team/tasks")
def add_team_task(review_id: str, data: dict, user: User = Depends(current_user), db: Session = Depends(get_db)):
    review, role = team_access(db, review_id, user)
    if role == "Viewer": raise HTTPException(403, "Viewer access is read-only.")
    title = str(data.get("title", "")).strip()
    if not title or len(title) > 240: raise HTTPException(422, "Task title is required (maximum 240 characters).")
    c = get_or_create_collaboration(db, review)
    tasks = list(c.assignments or [])
    task = {"id": secrets.token_hex(12), "task": title, "member": str(data.get("assignee", "Unassigned"))[:120], "status": "To do", "created_by": user.name, "created_at": datetime.now(timezone.utc).isoformat()}
    tasks.append(task); c.assignments = tasks[-300:]; db.commit()
    return {"tasks": c.assignments}

@app.patch("/api/v1/reviews/{review_id}/team/tasks/{task_id}")
def update_team_task(review_id: str, task_id: str, data: dict, user: User = Depends(current_user), db: Session = Depends(get_db)):
    review, role = team_access(db, review_id, user)
    if role == "Viewer": raise HTTPException(403, "Viewer access is read-only.")
    c = get_or_create_collaboration(db, review); tasks = list(c.assignments or [])
    task = next((x for x in tasks if x.get("id") == task_id), None)
    if not task: raise HTTPException(404, "Task not found.")
    status = str(data.get("status", task.get("status", "To do")))
    if status not in ("To do", "In progress", "Blocked", "Done"): raise HTTPException(422, "Invalid task status.")
    task["status"] = status; task["updated_by"] = user.name; task["updated_at"] = datetime.now(timezone.utc).isoformat()
    c.assignments = tasks; db.commit(); return {"tasks": tasks}
