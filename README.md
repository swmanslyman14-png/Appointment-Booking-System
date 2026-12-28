# Medical Appointment Booking System

Full-stack medical appointment booking application for patients, doctors, and administrators.

## Architecture

- **Frontend:** React 18 + Vite + Ant Design (bilingual English / Arabic with RTL).
- **Backend:** Node.js (Express) with Controller → Service → Repository layers and Zod validation.
- **ORM:** Prisma (`backend/prisma/schema.prisma`, custom schema `clinic`).
- **Database & Auth:** Supabase PostgreSQL + Supabase Auth (email/password, refresh tokens, password recovery, RBAC).
- **Containers & Hosting:** Docker Compose (local backend + frontend), Vercel (`vercel.json`).

## Environment Variables

Copy `backend/.env.example` to `backend/.env` and fill in your Supabase credentials:

- `DATABASE_URL` / `DIRECT_URL` — Supabase PostgreSQL connection strings.
- `SUPABASE_URL` — Your Supabase project HTTPS URL.
- `SUPABASE_ANON_KEY` — Public anon key.
- `SUPABASE_SERVICE_ROLE_KEY` — Backend-only service role key (never expose to the frontend or commit to Git).
- `PASSWORD_REDIRECT_URL` — e.g. `http://localhost:5173/reset-password`.
- `CORS_ORIGIN` — Comma-separated allowed origins (default `http://localhost:5173`).

For the frontend, copy `frontend/.env.example` to `frontend/.env` to override `VITE_API_URL` (default `http://localhost:5000/api`).

## Run with Docker Compose

```powershell
docker compose --env-file .\backend\.env up -d --build
docker compose --env-file .\backend\.env ps
```

- Frontend: `http://localhost:5173`
- Backend health check: `http://localhost:5000/api/health`

Docker Compose runs the `backend` and `frontend` services against your configured Supabase project.

## Run Locally Without Docker

### Backend

```powershell
cd backend
cp .env.example .env
npm ci
npm run prisma:generate
npm run dev
```

Database migrations are applied separately with `DIRECT_URL`:

```powershell
npm run prisma:deploy
npm run db:seed
```

Operator scripts in `backend/prisma/`:
- `seed.js` — Seeds specialties.
- `bootstrap-admin.js` — Creates an initial administrator account in Supabase Auth and `clinic.users`.
- `link-auth-identities.js` — Dry-run / apply script to link existing `clinic.users` rows to Supabase Auth IDs.

### Frontend

```powershell
cd frontend
cp .env.example .env
npm ci
npm run dev
```

## Tests

| Command | Directory | What it needs |
|---|---|---|
| `npm run test:unit` | `backend/` | Nothing (repositories and Supabase Auth are mocked) |
| `npm run test:integration` | `backend/` | Local PostgreSQL database named `*_test` (`TEST_DATABASE_URL`); Supabase Auth is faked in memory |
| `npm test` | `backend/` | Both unit and integration suites |
| `npm test` | `frontend/` | Nothing |
| `npm run build` | `frontend/` | Nothing |

Integration tests apply the Prisma migrations and `TRUNCATE` all tables, so they refuse to run unless the database name ends in `_test`.

## Database Integrity Rules (Raw SQL)

Prisma cannot express these constraints directly, so they live in `backend/prisma/migrations_supabase/00000000000000_baseline/migration.sql` (and historical `backend/prisma/migrations/`):

- `uq_bookings_one_active_per_slot`: partial unique index ensuring a slot cannot have two active bookings.
- `ex_slots_no_overlap`: GiST exclusion constraint preventing overlapping `Available` slots for the same doctor (`btree_gist`).
- `CHECK` constraints for role, slot status, booking status, booking type, and `end_time > start_time`.

`database/schema.sql` is retained as the original standalone schema reference; migrations use `backend/prisma/migrations_supabase/`.

## Documentation

- `docs/DESIGN_PATTERNS.md` — Factory, Repository, Singleton, Policy, Unit of Work, and DI container overview.
- `docs/FRONTEND_INTEGRATION.md` — API endpoints, error codes, and UI states.
- `docs/AGILE_WORKFLOW.md` — Branch, PR, and Jira workflow notes.
- `docs/engineering-audit/` — Historical audit and compliance reports.
- `docs/jira/` & `scripts/create-branches.sh` — Sprint tickets and helper branch script.
