# ReqoraX API

See the root `README.md` for complete setup, frontend integration, environment variables, endpoints and roadmap.

Local setup:
1. Create and activate a Python virtual environment.
2. `pip install -r requirements.txt`
3. Copy `.env.example` to `.env`; change `JWT_SECRET`.
4. `alembic upgrade head`
5. `uvicorn app.main:app --reload --port 8000`

SQLite is the default for local development. PostgreSQL is supported through `DATABASE_URL` and Docker Compose.


## Judge demo account (local)
Copy `.env.example` to `.env` and keep the `DEMO_EMAIL` and `DEMO_PASSWORD` values configured to enable automatic judge-account seeding at backend startup. The demo account is created only if it does not already exist. If the account was previously created with a different password, update/reset that account's password in the database before signing in. For production, configure these values as deployment environment variables and rotate the demo password after judging.
