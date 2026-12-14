# ReqoraX — Evidence-first AI Project Brief Intelligence

ReqoraX turns unstructured client messages into evidence-backed project requirements, clarification decisions, visual product concepts and execution-ready draft documents.

## What's included in this round

### Core intelligence
- Requirement extraction and Confirmed / Unclear / Missing classification.
- Exact-source Quote Guard and optional Gemini-assisted claim-support check.
- Missing requirement suggestions, ambiguity/contradiction detection and Decision Cards.
- Reply Reconciler with requirement history and scope-change logging.
- Evidence confidence indicators (transparent heuristics, not model probabilities).

### Visual Brief Studio
- Screen-by-screen low-fidelity wireframe concepts.
- Brief-keyword based moodboard palette and typography direction.
- Generic system architecture diagram and user journey flow.
- Export visual concepts as SVG / JSON / text. These are generated concept assets, not final AI-rendered production designs or client-approved designs.

### Project planning
- Indicative complexity, timeline and cost range.
- Milestone/task breakdown, dependency prompts and resource suggestions.
- Estimates are heuristic placeholders and must be reviewed; they are not quotes or commitments.

### Scope and documents
- Confirmed scope baseline, open decisions and change history.
- Change-impact checklist and evidence confidence view.
- Project proposal, SRS and SOW draft exports (HTML; print/save as PDF from browser).
- Requirement register CSV and full review JSON exports.
- Internal review/sign-off tracker.

## Round 3 roadmap (not implemented in this round)
1. Secure client collaboration portal with shareable review links, comments and client approvals.
2. Real-time team workspace with roles, assignments and collaborative review.
3. Email / WhatsApp integrations for brief intake, reply sync and notifications.
4. Predictive project intelligence trained on project outcomes for delivery-risk and scope-impact forecasting.

## Project structure

- `src/` — React + Vite frontend.
- `backend/` — FastAPI API, authentication, SQLAlchemy models, SQLite/PostgreSQL support, Alembic migrations and tests.

## 1. Start backend (local SQLite)

```bash
cd backend
python -m venv .venv
# Windows: .venv\\Scripts\\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env
```

Edit `backend/.env`, set a long random `JWT_SECRET`, then:

```bash
alembic upgrade head  # includes migration 0003_collaboration
uvicorn app.main:app --reload --port 8000
```

API docs: http://localhost:8000/docs  
Health: http://localhost:8000/health

## 2. Start React frontend

In a second terminal at the project root:

```bash
npm install
```

Create `.env.local` in the project root:

```env
VITE_API_URL=http://localhost:8000
```

Then:

```bash
npm run dev
npm test
npm run build
```

Open http://localhost:5173 and create an account.

## 3. PostgreSQL (optional)

From `backend/`, copy `.env.example` to `.env`, set a strong `JWT_SECRET` and `POSTGRES_PASSWORD`, then:

```bash
docker compose up --build -d
```

## API endpoints

- `POST /api/v1/auth/signup`, `POST /api/v1/auth/login`, `GET /api/v1/auth/me`
- `POST /api/v1/analyse`
- `GET /api/v1/reviews`, `POST /api/v1/reviews`, `GET /api/v1/reviews/{id}`, `PUT /api/v1/reviews/{id}`, `DELETE /api/v1/reviews/{id}`
- `GET /api/v1/reviews/{id}/requirements`, `GET /api/v1/reviews/{id}/history`\n- `POST/GET/PUT /api/v1/reviews/{id}/collaboration`\n- `GET /api/v1/collaboration/{share_token}`, `POST /api/v1/collaboration/{share_token}/feedback`\n- `POST /api/v1/intake/{intake_token}`
- `POST /api/v1/reviews/{id}/reconcile`

Analysis drafts and saved reviews are persisted for the authenticated user. The Home screen includes a per-account Report History list; selecting a row reopens that exact saved report. The backend scopes report listing and retrieval to the authenticated account.

### Demo workspace
The backend can seed a demo account and three sample reports (e-commerce, healthcare, and EdTech) on first startup. To enable it, set unique `DEMO_EMAIL` and `DEMO_PASSWORD` values in `backend/.env`. No demo credentials are included in the repository. The demo account is intended only for sample data; do not store private client information in it.

## AI configuration

Without `GEMINI_API_KEY`, the backend uses the deterministic rules engine. To enable server-side Gemini extraction and Gate 2 quote-support checking, add `GEMINI_API_KEY` and optionally `GEMINI_MODEL` to `backend/.env`. Keep secrets on the backend only. Exact quote matching (Gate 1) always runs server-side.

## Important limitations before production

This is a feature-complete prototype baseline, not a production-certified SaaS. Visual concepts are low-fidelity generated layouts/diagrams, not photorealistic image generation. Cost and timeline figures are heuristics. Before public launch add rate limiting, email verification, password reset, refresh-token rotation, privacy/retention controls, backups, monitoring, and a security review. Never commit `.env` files.

## Round 3 setup notes
After deploying the updated backend, run `alembic upgrade head` against the production database (for Vercel, run the migration from a trusted local environment using the same `DATABASE_URL`). Then redeploy the frontend and backend. A saved review must have a backend `serverId` before its collaboration space can be created. Share links are bearer links: anyone who receives one can view that review and submit feedback, so share only with intended recipients. The intake endpoint accepts JSON `{ "message": "...", "sender": "...", "channel": "email|whatsapp|web" }`. Automated email/WhatsApp ingestion is not active until a provider webhook is configured.

## Round 3 — Shared team workspace

The Collaboration tab now includes a shared team area:

- Invite a teammate by email and generate a unique invitation URL. The invitee must sign in or create an account using that exact email, then open the URL to join.
- Owner/Admin/Member/Viewer roles are enforced by the API. Viewer access is read-only.
- All members can open the same saved project from their own Report history.
- The shared brief is stored on the server with a version check to prevent silent overwrites.
- Team comments and task status are stored centrally and appear for all members.
- The workspace refreshes from the server every 3.5 seconds. This is near-real-time polling, not character-by-character Google Docs co-editing or live cursor presence.

### Database update

For PostgreSQL deployments, run the new migration from the backend directory:

```bash
alembic upgrade head
```

This applies migration `0004_shared_team_workspace` after the existing collaboration migration. Back up the database before applying migrations. For local SQLite, the app's `create_all` creates the new tables on startup; existing SQLite databases may need a restart after pulling the update.

### Invitation flow

1. Open a saved audit and go to **Collaboration**.
2. Create the collaboration space if it has not already been created.
3. In **Shared team workspace**, enter the teammate's account email and select a role.
4. Copy and send the generated invitation URL yourself. Automated email delivery is not configured.
5. The teammate signs in with that email and opens the invitation URL. The project then appears in their Report history.

### Important deployment note

This implementation uses authenticated HTTP endpoints and 3.5-second polling so it can work on the current Vercel API deployment model. True simultaneous character-level editing, cursor/presence indicators, and conflict-free rich-text co-editing would require a persistent WebSocket/realtime service or a collaboration provider and are not claimed as implemented here.


## Profile and optional PIN lock
- Open **Edit profile** from the workspace sidebar or Home header.
- Update name, email, post/designation, bio and profile picture (any image file up to 2 MB).
- Optional 4–6 digit PIN is stored as a password hash on the backend. When enabled, a new browser tab/session asks for the PIN after normal account authentication.
- Apply database migration `0005_user_profile_pin` before deploying. Back up the database first.
- The PIN is an additional app-level lock and does not replace account password or server-side authorization.

## Team collaboration updates (December 2026)

The Collaboration workspace now includes invitation tracking for the active project, incoming invitations for the signed-in email, and a list of projects where the account is an owner or team member. Project invitations support status filters, copying links, revoking pending invitations, and generating a fresh link when resending. Newly created and resent invitation links expire after 7 days. Existing shared brief, comments, and task-board UI has been retained.

### Database migration

Run from the `backend` directory after configuring `DATABASE_URL`:

```bash
alembic upgrade head
```

Migration `0006_invitation_lifecycle` adds `expires_at` and `revoked_at` to `team_invitations`. Apply the migration before using the updated invitation endpoints against an existing database.

### Invitation delivery

Email delivery is not configured in this project. ReqoraX generates secure invitation URLs; a project admin must copy and send the link to the invitee. The invitee must sign in using the invited email address.

### Local run

Backend (from `backend`):

```bash
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Frontend (from the repository root):

```bash
npm install
# Set VITE_API_URL in your local environment, e.g. http://localhost:8000
npm run dev
```

This package intentionally excludes `node_modules`, virtual environments, local databases, `.env` files, and secrets. The invitation lifecycle and multi-project listing endpoints were syntax-checked; the existing Python engine tests passed. A full frontend production build and full API integration test could not be run in this environment because frontend dependency installation timed out and the local Python environment lacks `python-jose`.


## Local account persistence
- Create project-root `.env.local` containing `VITE_API_URL=http://localhost:8000`.
- Create `backend/.env` from `backend/.env.example` and set a stable `JWT_SECRET`.
- Start the API from `backend/`: `uvicorn app.main:app --reload --port 8000`.
- SQLite data is stored at `backend/reqorax.db`; keep this file between runs.
- Restart Vite after editing `.env.local`. Without `VITE_API_URL`, the frontend uses browser-local fallback storage.
