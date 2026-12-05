# Medical Appointment Booking System

React + Express + Prisma + PostgreSQL application (patients, doctors, administrators; JWT + RBAC).

## Run everything with Docker

```bash
cp .env.example .env        # optional, every value has a development default
docker compose up --build   # db + backend; migrations and demo seed run automatically
curl http://localhost:5000/api/health
```

Demo accounts (seed): `admin@clinic.test / Admin12345`, `dr.sara@clinic.test / Doctor12345`,
`patient@clinic.test / Patient12345`.

## Run the API without Docker

```bash
cd backend
cp .env.example .env
npm install
docker compose up -d db     # or any local PostgreSQL 14+
npx prisma migrate deploy && npx prisma db seed
npm run dev
```

## Tests

| Command | What it needs |
|---|---|
| `npm run test:unit` | nothing (no database; repositories are mocked) |
| `npm run test:integration` | PostgreSQL with a database named `*_test` (`TEST_DATABASE_URL`; created automatically by the compose `db` service as `clinic_test`) |
| `npm test` | both |

The integration tests apply the real migrations, then drive the real Express app with supertest.
They TRUNCATE all tables, so they refuse to run on a database whose name does not end in `_test`.

## Database rules that Prisma cannot express (raw SQL in the migration)

* `uq_bookings_one_active_per_slot`: unique `bookings(slot_id) WHERE status = 'Active'`; a slot cannot be double booked.
* `ex_slots_no_overlap`: `EXCLUDE USING gist (doctor_id WITH =, tstzrange(start_time, end_time) WITH &&) WHERE status = 'Available'`;
  a doctor cannot have overlapping enabled slots (needs `btree_gist`, created by the migration).
* CHECK constraints for role / slot status / booking status / booking type and `end_time > start_time`.

Never regenerate `prisma/migrations/*_init` from the schema alone; that would drop these.
The deployed schema and migration history live in `backend/prisma/schema.prisma` and
`backend/prisma/migrations/`. `database/schema.sql` is retained as the original standalone
schema reference; Docker Compose does not execute it.
Slot writes also take a row lock on the doctor (`DoctorRepository.lockById`) because concurrent
overlapping inserts into an exclusion constraint can otherwise deadlock (40P01).

## Design patterns (for the defense)

* **Factory**: `src/patterns/BookingFactory.js` builds Normal / Follow-up booking payloads.
* **Repository**: `src/repositories/*` hide Prisma behind domain-oriented methods.
* **Singleton**: `src/config/prisma.js` (one PrismaClient / connection pool).
* Also: Policy objects (pure business rules), Unit of Work (`TransactionManager`), dependency injection (`container.js`).

## More documentation

* `docs/DESIGN_PATTERNS.md`: where each pattern is and why (for the defense)
* `docs/FRONTEND_INTEGRATION.md`: endpoints, error codes and UI states the frontend must handle
* `docs/AGILE_WORKFLOW.md`: branch/PR/Jira steps and suggested tickets

## Frontend (React + Vite + Ant Design)

```bash
cd frontend
cp .env.example .env     # VITE_API_URL=http://localhost:5000/api
npm install
npm run dev              # http://localhost:5173 (needs the API running)
```

`docker compose up --build` also serves the UI on http://localhost:5173. The UI is bilingual
(English / Arabic with RTL), role-based (Patient, Doctor, Administrator) and fully bound to the API.
Extra endpoint added for the admin slot screen: `GET /api/admin/doctors/:id/slots`.

## Team workflow

* CI (`.github/workflows/ci.yml`) runs unit + integration tests and the frontend build on every PR.
* Jira import file, sprint plan and branch names per ticket: `docs/jira/`.
* `scripts/create-branches.sh` creates the `feature/MAB-xx-*` branches.
