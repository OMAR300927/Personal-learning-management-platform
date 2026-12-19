# Personal Learning Management Platform

A private learning workspace for organizing learning paths, tracking tasks and
study time, and setting weekly learning goals. The application is a modular
monolith with a React single-page app, a FastAPI backend, relational databases,
and a scheduled backend worker.

## What the application does

- Sign in or register with email/password or Google through Clerk.
- Organize learning paths into stages and tasks, attach links, and reorder items.
- Track task status and path completion.
- Record learning time against a learning path.
- Set weekly learning-hour and completed-task goals.
- Review weekly and calendar-month learning statistics on the dashboard.
- Keep each user's learning data private and enforce ownership in the backend.
- Sign out from the authenticated application shell.

Weeks run Saturday through Friday and use the user's timezone. Learning-time
entries in ended weeks and finalized weekly goal snapshots are historical and
immutable. The MVP is English-only, desktop-first, and responsive.

## Technology

| Area | Technology |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Frontend routing and server state | React Router, TanStack Query |
| Authentication | Clerk |
| Backend API | FastAPI, Pydantic |
| Persistence and migrations | SQLAlchemy 2, Alembic |
| Local database | SQLite with `aiosqlite` |
| Production database | PostgreSQL with `asyncpg` |
| Weekly snapshot and deletion retry worker | Python backend worker, scheduled through GitHub Actions |
| Backend tests | pytest |
| Frontend tests | Vitest, React Testing Library, Playwright |
| Charts and visual indicators | Accessible HTML/CSS progress indicators |
| Icons | Text labels and lightweight symbols |

The backend is authoritative for validation, access control, business rules,
and persistence. The browser sends Clerk-authenticated REST/JSON requests to
the versioned API under `/api/v1`.

## Repository map

```text
backend/                 FastAPI application, migrations, worker, and tests
frontend/                React application, frontend tests, and Playwright journeys
.github/workflows/       Scheduled worker workflow
spec.md                  Product requirements and acceptance criteria
plan.md                  Architecture decisions and technology choices
tasks.md                 Implementation tasks, dependencies, and completion status
backend-strucuture.md    Approved backend layout and responsibilities
frontend-structure.md    Approved frontend layout and responsibilities
UI-design/               Product visual reference material
```

### Backend areas

- `backend/app/api/`: versioned HTTP routes.
- `backend/app/services/`: product rules, persistence operations, and orchestration.
- `backend/app/models/` and `backend/app/schemas/`: database models and API contracts.
- `backend/app/auth/`: Clerk JWT validation and authenticated-user dependencies.
- `backend/app/worker/`: weekly snapshot finalization and Clerk deletion retries.
- `backend/migrations/`: application database schema.
- `backend/deletion_ledger_migrations/`: independent account-deletion ledger schema.
- `backend/tests/`: unit, API, worker, and optional PostgreSQL integration tests.

### Frontend areas

- `frontend/src/app/`: providers and application routes.
- `frontend/src/auth/`: protected navigation and session-expiry recovery.
- `frontend/src/api/`: authenticated API client and API error handling.
- `frontend/src/features/`: authentication, dashboard, learning paths, learning
  time, and weekly goals.
- `frontend/src/layouts/`: authenticated and authentication page layouts.
- `frontend/src/test/`: shared Vitest setup and rendering helpers.
- `frontend/e2e/`: focused Playwright user journeys.

## Local development

### Prerequisites

- Python 3.11 or newer.
- [`uv`](https://docs.astral.sh/uv/) for backend dependencies and commands.
- Node.js and npm for the frontend.
- Clerk development credentials for testing real authentication flows.

### Backend

From the repository root:

```bash
cd backend
uv sync
cp .env.example .env
mkdir -p data
```

The example file contains blank settings to fill in. For local SQLite, set
`DATABASE_URL=sqlite+aiosqlite:///./data/app.db` and
`DELETION_LEDGER_DATABASE_URL=sqlite+aiosqlite:///./data/deletion-ledger.db`.
Configure the Clerk issuer, JWKS URL, authorized frontend origin, and secret
key for authenticated API use. Fill in or remove other blank settings so they
do not override application defaults. Do not commit `.env` files or secrets.

Apply both database schemas before starting the API:

```bash
uv run alembic upgrade head
uv run alembic -c alembic-deletion-ledger.ini upgrade head
```

Start the API:

```bash
uv run uvicorn app.main:app --reload
```

The default API prefix is `/api/v1`. The basic health endpoint is
`/api/v1/health`; the database health endpoint is `/health/db`. The API's
OpenAPI document is available at `/openapi.json`.

Run backend tests:

```bash
uv run pytest
```

PostgreSQL integration tests run only when `TEST_POSTGRES_URL` is configured;
otherwise those tests are skipped.

### Frontend

In another terminal, from the repository root:

```bash
cd frontend
npm ci
cp .env.example .env
```

Set `VITE_API_BASE_URL` to the backend API base URL (for example,
`http://localhost:8000/api/v1`) and set `VITE_CLERK_PUBLISHABLE_KEY` to the
Clerk publishable key. In Clerk, enable email/password and Google and disable
email verification to match the agreed registration flow.

Start the frontend:

```bash
npm run dev
```

Frontend scripts (run from `frontend/`):

```bash
npm test             # Vitest unit and component tests
npm run test:e2e     # Playwright browser journeys
npm run lint         # Oxlint
npm run build        # TypeScript project build and Vite production build
npm run preview      # Preview the production build locally
```

The routine Playwright suite uses a mock Clerk session and mocked API responses.
It covers protected-route login recovery, keyboard skip navigation, desktop and
mobile overflow, and the core learning-path/goal flow. The real Clerk
integration should be smoke-tested separately in a controlled environment
with `VITE_CLERK_PUBLISHABLE_KEY` and `VITE_API_BASE_URL` configured.

The React Compiler is not enabled. The frontend lint command uses Oxlint; the
optional type-aware Oxlint configuration described in the original frontend
template is not required by this project.

### Frontend accessibility and performance

Run the browser suite at desktop and mobile viewport sizes, along with the
frontend tests, lint, and build commands above. These checks cover selected
accessibility and responsive behaviors, but the local mock suite cannot measure
production Core Web Vitals or API p95 latency. Those measurements require
production-like infrastructure and representative usage.

## Authentication and account deletion

Clerk handles identity, sessions, email/password authentication, Google sign-in,
and sign-out. The backend verifies Clerk session tokens and derives the current
user identity from the verified token; clients cannot choose an owner ID.

The backend includes an account-deletion workflow that blocks access through an
independent deletion ledger, deletes live application data, and requests Clerk
identity deletion. The API endpoint is `DELETE /api/v1/account`. The frontend
currently provides sign-out but does not expose a self-service account-deletion
screen. Any admin-operated deletion process must invoke the backend workflow;
deleting only the Clerk identity would not remove application data or create the
deletion tombstone.

## Weekly worker and production

The worker finalizes immutable weekly goal snapshots and retries pending Clerk
account deletions. The repository's GitHub Actions workflow runs it every
15 minutes and supports manual dispatch:

- `.github/workflows/scheduled-worker.yml`

The production deployment has been completed. The deployment uses PostgreSQL;
the application database and deletion ledger must remain separate. Provider
configuration and protected production secrets are managed outside the
application source.

## Follow-up work

These are the three areas to revisit; they are not instructions to change the
current product behavior immediately:

1. **Account-deletion experience and policy:** The backend workflow exists, but
   the frontend has no account-deletion UI. The current specification expects
   user-initiated deletion. Decide whether to implement that UI or formally
   adopt an admin-managed process, and ensure the process calls the backend
   deletion workflow rather than deleting the Clerk identity alone.
2. **T-029 quality verification:** Confirm the accessibility and responsive
   checks and record production-like Core Web Vitals (LCP, INP, CLS) and API
   p95 measurements against the targets in `spec.md`. WCAG 2.2 AA is a target,
   not a formal certification requirement. The local mock suite does not provide
   production performance measurements.
3. **T-031 operational verification:** The application is deployed. Confirm
   that the hosting setup satisfies the operational requirements: encrypted
   production storage and backups, automatic backup expiry, monitoring and
   alerts, and a tested restore procedure that replays the independent deletion
   ledger before restored data is made accessible.

See `tasks.md` for current task statuses and completion criteria.

## Project documentation

- [`spec.md`](./spec.md): product scope, functional requirements, business
  rules, acceptance criteria, and quality targets.
- [`plan.md`](./plan.md): approved architecture and technology decisions.
- [`tasks.md`](./tasks.md): implementation sequence, dependencies, and status.
- [`backend-strucuture.md`](./backend-strucuture.md): backend structure.
- [`frontend-structure.md`](./frontend-structure.md): frontend structure.
