/**
 * Integration-test harness: a real Express app + real Prisma client + real PostgreSQL.
 * Supabase Auth is replaced by an in-memory fake, so no real project is ever called.
 *
 * Safety: the suites TRUNCATE every table, so they only run against a database whose
 * name ends with "_test" (TEST_DATABASE_URL). Your dev database can never be wiped.
 */
import 'dotenv/config';
import { execSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toPlain } from '../../src/utils/serialize.js';

const BACKEND_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SUPABASE_URL = 'https://supabase.test';
export const PASSWORD = 'Passw0rd123';

const accounts = new Map(); // email -> account
const sessions = new Map(); // access token -> account

function addAccount(email, password, full_name) {
  const account = { id: randomUUID(), email, password, full_name };
  accounts.set(email, account);
  return account;
}

const identityOf = ({ id, email, full_name }) => ({
  id,
  email,
  email_confirmed_at: new Date().toISOString(),
  user_metadata: { full_name },
});

const reply = (status, data) => new Response(JSON.stringify(data), { status });

async function fakeSupabase(input, options = {}) {
  const url = new URL(input);
  if (url.origin !== SUPABASE_URL) throw new Error(`Unexpected network call: ${url.origin}`);
  const route = `${options.method} ${url.pathname.replace('/auth/v1/', '')}`;
  const body = options.body ? JSON.parse(options.body) : {};
  const token = options.headers.Authorization.replace('Bearer ', '');

  if (route === 'POST signup' || route === 'POST admin/users') {
    if (accounts.has(body.email)) return reply(422, { error_code: 'email_exists' });
    return reply(200, identityOf(addAccount(body.email, body.password, body.data?.full_name)));
  }
  if (route === 'POST token') {
    const account = accounts.get(body.email);
    if (!account || account.password !== body.password) {
      return reply(400, { error_code: 'invalid_credentials' });
    }
    const access_token = `test.${randomUUID()}.token`;
    sessions.set(access_token, account);
    return reply(200, { access_token, refresh_token: randomUUID(), user: identityOf(account) });
  }
  if (route === 'GET user') {
    const account = sessions.get(token);
    return account ? reply(200, identityOf(account)) : reply(401, { error_code: 'bad_jwt' });
  }
  if (route.startsWith('DELETE admin/users/')) {
    const id = url.pathname.split('/').pop();
    for (const [email, account] of accounts) if (account.id === id) accounts.delete(email);
    return reply(200, {});
  }
  throw new Error(`Fake Supabase does not support: ${route}`);
}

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
  // DIRECT_URL must be overridden too: Prisma migrations prefer it over DATABASE_URL.
  process.env.DATABASE_URL = process.env.DIRECT_URL = testDatabaseUrl();
  Object.assign(process.env, {
    NODE_ENV: 'test',
    SUPABASE_URL,
    SUPABASE_ANON_KEY: 'test-anon-key',
    SUPABASE_SERVICE_ROLE_KEY: 'test-service-key',
    PASSWORD_REDIRECT_URL: 'http://localhost:5173/reset-password',
  });
  globalThis.fetch = fakeSupabase;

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

export async function resetDatabase(prisma) {
  accounts.clear();
  sessions.clear();
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE clinic.bookings, clinic.appointment_slots, clinic.doctors, clinic.patients, clinic.specialties, clinic.users RESTART IDENTITY CASCADE'
  );
}

const createUser = async (prisma, { role, email, full_name }) => {
  const user = await prisma.user.create({ data: { role, email, full_name, auth_id: randomUUID() } });
  accounts.set(email, { id: user.auth_id, email, password: PASSWORD, full_name });
  return user;
};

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
