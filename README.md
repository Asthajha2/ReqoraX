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
alembic upgrade head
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
- `GET /api/v1/reviews/{id}/requirements`, `GET /api/v1/reviews/{id}/history`
- `POST /api/v1/reviews/{id}/reconcile`

Analysis drafts and saved reviews are persisted for the authenticated user. The Home screen includes a per-account Report History list; selecting a row reopens that exact saved report. The backend scopes report listing and retrieval to the authenticated account.

### Demo workspace
The backend can seed a demo account and three sample reports (e-commerce, healthcare, and EdTech) on first startup. To enable it, set unique `DEMO_EMAIL` and `DEMO_PASSWORD` values in `backend/.env`. No demo credentials are included in the repository. The demo account is intended only for sample data; do not store private client information in it.

## AI configuration

Without `GEMINI_API_KEY`, the backend uses the deterministic rules engine. To enable server-side Gemini extraction and Gate 2 quote-support checking, add `GEMINI_API_KEY` and optionally `GEMINI_MODEL` to `backend/.env`. Keep secrets on the backend only. Exact quote matching (Gate 1) always runs server-side.

## Important limitations before production

This is a feature-complete prototype baseline, not a production-certified SaaS. Visual concepts are low-fidelity generated layouts/diagrams, not photorealistic image generation. Cost and timeline figures are heuristics. Before public launch add rate limiting, email verification, password reset, refresh-token rotation, privacy/retention controls, backups, monitoring, and a security review. Never commit `.env` files.
