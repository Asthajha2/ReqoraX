from fastapi import FastAPI, Depends, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import select
from .config import settings
from .database import Base, engine, get_db, SessionLocal
from .models import User, Review, AuditEvent, Requirement, RequirementEvent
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
    rows=db.scalars(select(Review).where(Review.owner_id==user.id).order_by(Review.updated_at.desc())).all()
    return [{"id":r.id,"title":r.title,"created_at":r.created_at.isoformat(),"updated_at":r.updated_at.isoformat()} for r in rows]

@app.get("/api/v1/reviews/{review_id}")
def get_review(review_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    row=db.scalar(select(Review).where(Review.id==review_id,Review.owner_id==user.id))
    if not row: raise HTTPException(404,"Review not found.")
    result=dict(row.snapshot); result["review"]=dict(result["review"]); result["review"]["serverId"]=row.id
    return result

@app.put("/api/v1/reviews/{review_id}")
def update_review(review_id: str, data: ReviewSaveIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    row=db.scalar(select(Review).where(Review.id==review_id,Review.owner_id==user.id))
    if not row: raise HTTPException(404,"Review not found.")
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
    row=db.scalar(select(Review).where(Review.id==review_id,Review.owner_id==user.id))
    if not row: raise HTTPException(404,"Review not found.")
    items=db.scalars(select(Requirement).where(Requirement.review_id==review_id).order_by(Requirement.created_at.asc())).all()
    return [{"id":x.id,"client_item_id":x.client_item_id,"label":x.label,"text":x.text,"quote":x.quote,
             "category":x.category,"priority":x.priority,"source":x.source,"dismissed":x.dismissed,
             "created_at":x.created_at.isoformat(),"updated_at":x.updated_at.isoformat()} for x in items]

@app.get("/api/v1/reviews/{review_id}/history")
def review_history(review_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    row=db.scalar(select(Review).where(Review.id==review_id,Review.owner_id==user.id))
    if not row: raise HTTPException(404,"Review not found.")
    events=db.scalars(select(AuditEvent).where(AuditEvent.review_id==review_id,AuditEvent.owner_id==user.id).order_by(AuditEvent.created_at.asc())).all()
    return [{"id":x.id,"event_type":x.event_type,"detail":x.detail,"created_at":x.created_at.isoformat()} for x in events]

@app.delete("/api/v1/reviews/{review_id}", status_code=204)
def delete_review(review_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    row=db.scalar(select(Review).where(Review.id==review_id,Review.owner_id==user.id))
    if not row: raise HTTPException(404,"Review not found.")
    db.add(AuditEvent(owner_id=user.id,review_id=row.id,event_type="review_deleted",detail={})); db.delete(row); db.commit(); return Response(status_code=204)

@app.post("/api/v1/reviews/{review_id}/reconcile")
def reconcile_review(review_id: str, data: ReconcileIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    row=db.scalar(select(Review).where(Review.id==review_id,Review.owner_id==user.id))
    if not row: raise HTTPException(404,"Review not found.")
    snapshot=dict(row.snapshot); snapshot["review"]=reconcile(snapshot["review"],data.reply); row.snapshot=snapshot
    sync_requirements(db, row, snapshot["review"])
    db.add(AuditEvent(owner_id=user.id,review_id=row.id,event_type="reply_reconciled",detail={"reply_length":len(data.reply)})); db.commit()
    result=dict(snapshot["review"]); result["serverId"]=row.id
    return {"review":result}
