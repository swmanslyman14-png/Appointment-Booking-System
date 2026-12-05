/**
 * Integration-test harness: a real Express app + real Prisma client + real PostgreSQL.
 *
 * Safety: the suites TRUNCATE every table, so they only run against a database whose
 * name ends with "_test" (TEST_DATABASE_URL). Your dev database can never be wiped.
 */
import 'dotenv/config';
import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcrypt';
import { toPlain } from '../../src/utils/serialize.js';

const BACKEND_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const PASSWORD = 'Passw0rd123';

function testDatabaseUrl() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    throw new Error(
      'TEST_DATABASE_URL is not set. Copy backend/.env.example to backend/.env and start the ' +
        'database (docker compose up -d db) before running the integration tests.'
    );
  }
  const database = new URL(url).pathname.replace(/^\//, '');
  if (!database.endsWith('_test')) {
    throw new Error(`Refusing to run: database "${database}" does not end with "_test".`);
  }
  return url;
}

/** Configures the environment, applies migrations, and builds the app. Call once per file. */
export async function bootstrap() {
  process.env.DATABASE_URL = testDatabaseUrl();
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'integration-test-secret-with-more-than-32-characters';
  process.env.BCRYPT_ROUNDS = '4';

  // Runs the real migration files (including the raw-SQL constraints) against the test DB.
  execSync('npx prisma migrate deploy', { cwd: BACKEND_ROOT, env: process.env, stdio: 'pipe' });

  // Imported dynamically because config/env.js reads process.env at import time.
  const [{ prisma }, { env }, { buildContainer }, { createApp }, { systemClock }] = await Promise.all([
    import('../../src/config/prisma.js'),
    import('../../src/config/env.js'),
    import('../../src/container.js'),
    import('../../src/app.js'),
    import('../../src/config/clock.js'),
  ]);
  const app = createApp({ container: buildContainer({ prisma, env, clock: systemClock }), env });
  return { prisma, app };
}

export const resetDatabase = (prisma) =>
  prisma.$executeRawUnsafe(
    'TRUNCATE TABLE bookings, appointment_slots, doctors, patients, specialties, users RESTART IDENTITY CASCADE'
  );

const createUser = async (prisma, { role, email, full_name }) =>
  prisma.user.create({
    data: { role, email, full_name, password_hash: await bcrypt.hash(PASSWORD, 4) },
  });

export const createSpecialty = async (prisma, name = 'Cardiology') =>
  toPlain(await prisma.specialty.create({ data: { specialty_name: name } }));

export async function createAdmin(prisma, email = 'admin@test.local') {
  return toPlain(await createUser(prisma, { role: 'Administrator', email, full_name: 'Admin' }));
}

export async function createDoctor(prisma, { email = 'doctor@test.local', specialty_id }) {
  const user = await createUser(prisma, { role: 'Doctor', email, full_name: `Dr ${email}` });
  const doctor = await prisma.doctor.create({ data: { user_id: user.user_id, specialty_id } });
  return toPlain(doctor);
}

export async function createPatient(prisma, email = 'patient@test.local') {
  const user = await createUser(prisma, { role: 'Patient', email, full_name: `Patient ${email}` });
  return toPlain(await prisma.patient.create({ data: { user_id: user.user_id } }));
}

/** Creates a slot directly in the database (bypasses the API and its checks). */
export async function createSlotRow(prisma, { doctor_id, offsetMinutes = 0, durationMinutes = 30, status }) {
  const { start, end } = slotTimes(offsetMinutes, durationMinutes);
  return toPlain(
    await prisma.appointmentSlot.create({
      data: { doctor_id, start_time: start, end_time: end, ...(status ? { status } : {}) },
    })
  );
}

/**
 * A time window safely in the future (2 days ahead, on the hour) shifted by
 * `offsetMinutes`. Returns Dates and ISO strings (what the API expects).
 */
export function slotTimes(offsetMinutes = 0, durationMinutes = 30) {
  const base = new Date();
  base.setUTCMinutes(0, 0, 0);
  base.setUTCHours(base.getUTCHours() + 48);
  const start = new Date(base.getTime() + offsetMinutes * 60_000);
  const end = new Date(start.getTime() + durationMinutes * 60_000);
  return { start, end, start_time: start.toISOString(), end_time: end.toISOString() };
}

export async function login(request, app, email, password = PASSWORD) {
  const response = await request(app).post('/api/auth/login').send({ email, password });
  if (response.status !== 200) {
    throw new Error(`Login failed for ${email}: ${response.status} ${JSON.stringify(response.body)}`);
  }
  return response.body.token;
}

export const bearer = (token) => ({ Authorization: `Bearer ${token}` });
