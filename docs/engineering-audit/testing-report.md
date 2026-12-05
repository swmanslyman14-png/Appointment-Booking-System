# Testing Report

## Executed checks

| Check | Result |
|---|---|
| Frontend production build (`npm run build`) | Passed on Vite 8.4.1 and React Router 7.18.7. Vite produced route-level page chunks. The shared chunk is 710.59 kB minified (227.93 kB gzip), above its 500 kB warning threshold. |
| Docker Compose (`docker compose up --build -d`) | Passed with clean `npm ci` and Prisma ORM 7.10.1; database and backend reported healthy. `GET /api/health` and `http://localhost:5173` both returned HTTP 200. |
| Backend unit suite (`npm run test:unit`) | Passed on Prisma ORM 7.10.1: 99 tests, 0 failures. |
| Backend integration suite (`npm run test:integration`) | Passed on Prisma ORM 7.10.1 against the dedicated `clinic_test` PostgreSQL database: 60 tests, 0 failures. The suite applies migrations and verifies real API, persistence, RBAC, constraints, and concurrency behavior. |
| Frontend booking-view tests (`npm test`) | Passed: 2 tests, 0 failures. Upcoming and history classification is checked, including malformed dates remaining visible in history. |
| Translation key parity | Passed: 158 keys in English and 158 in Arabic, with no missing keys (previous recorded check). |
| Booking service unit tests | Included in the 99 passing backend tests; overlap rejection is covered. |
| Browser visual/RTL review | Opened the registration page in Chrome in English and Arabic; RTL layout was visible and centered. Full page, mobile-size, and role-flow visual checks remain outstanding. |
| npm security audit | Full audits passed: 0 known vulnerabilities in backend and frontend dependency trees. |

## Added but unexecuted integration coverage

- Follow-up after the patient's only previous booking with the doctor was cancelled.
- Rejecting a patient's overlapping bookings across doctors, allowing a different patient, and racing concurrent overlapping requests.
- Authenticated `GET /api/auth/me`, including doctor specialty data and exclusion of password fields.

## Remaining verification

- Visually inspect Arabic RTL and English LTR at desktop and mobile widths.
- Resolve or deliberately accept the shared-chunk size warning after measuring the runtime impact.
- Reduce or measure the shared frontend chunk warning before a production deployment.
