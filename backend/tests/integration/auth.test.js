import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import request from 'supertest';
import {
  PASSWORD,
  bearer,
  bootstrap,
  createAdmin,
  createDoctor,
  createPatient,
  createSpecialty,
  login,
  resetDatabase,
} from '../helpers/testApp.js';

let ctx;
before(async () => {
  ctx = await bootstrap();
});
after(() => ctx.prisma.$disconnect());
beforeEach(() => resetDatabase(ctx.prisma));

describe('POST /api/auth/register', () => {
  const payload = { full_name: 'Sam Smith', email: 'sam@test.local', password: PASSWORD };

  it('registers (201) and provisions the patient on first login', async () => {
    const res = await request(ctx.app).post('/api/auth/register').send(payload);
    assert.equal(res.status, 201);

    await login(request, ctx.app, payload.email);
    const user = await ctx.prisma.user.findUnique({
      where: { email: payload.email },
      include: { patient: true },
    });
    assert.equal(user.role, 'Patient');
    assert.ok(user.auth_id);
    assert.ok(user.patient);
  });

  it('rejects a duplicate email with 409 EMAIL_EXISTS', async () => {
    await request(ctx.app).post('/api/auth/register').send(payload);
    const res = await request(ctx.app).post('/api/auth/register').send(payload);
    assert.equal(res.status, 409);
    assert.equal(res.body.error, 'EMAIL_EXISTS');
  });

  it('treats emails case-insensitively', async () => {
    await request(ctx.app).post('/api/auth/register').send(payload);
    const res = await request(ctx.app)
      .post('/api/auth/register')
      .send({ ...payload, email: payload.email.toUpperCase() });
    assert.equal(res.status, 409);
  });

  it('returns 400 VALIDATION_ERROR with field details for a weak password', async () => {
    const res = await request(ctx.app).post('/api/auth/register').send({ ...payload, password: 'short' });
    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'VALIDATION_ERROR');
    assert.ok(res.body.details.some((detail) => detail.field === 'password'));
  });
});

describe('POST /api/auth/login', () => {
  it('returns 200 with a JWT, the role and the name', async () => {
    await createPatient(ctx.prisma, 'login@test.local');
    const res = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: 'login@test.local', password: PASSWORD });
    assert.equal(res.status, 200);
    assert.equal(res.body.role, 'Patient');
    assert.equal(res.body.token.split('.').length, 3);
  });

  it('returns the same 401 INVALID_LOGIN for a wrong password and an unknown email', async () => {
    await createPatient(ctx.prisma, 'login@test.local');
    const wrongPassword = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: 'login@test.local', password: 'Wrong12345' });
    const unknownEmail = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: 'nobody@test.local', password: PASSWORD });
    assert.equal(wrongPassword.status, 401);
    assert.equal(unknownEmail.status, 401);
    assert.deepEqual(wrongPassword.body, unknownEmail.body);
    assert.equal(wrongPassword.body.error, 'INVALID_LOGIN');
  });

  it('refuses a deactivated account', async () => {
    await createPatient(ctx.prisma, 'off@test.local');
    await ctx.prisma.user.update({ where: { email: 'off@test.local' }, data: { is_active: false } });
    const res = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: 'off@test.local', password: PASSWORD });
    assert.equal(res.status, 401);
  });

  it('puts the doctor profile id into the token for doctors', async () => {
    const specialty = await createSpecialty(ctx.prisma);
    await createDoctor(ctx.prisma, { email: 'doc@test.local', specialty_id: specialty.specialty_id });
    const token = await login(request, ctx.app, 'doc@test.local');
    const res = await request(ctx.app).get('/api/doctor/schedule').set(bearer(token));
    assert.equal(res.status, 200);
    assert.ok(res.body.doctor_id > 0);
  });

  it('returns only the signed-in user profile with role-specific database details', async () => {
    const specialty = await createSpecialty(ctx.prisma, 'Cardiology');
    await createDoctor(ctx.prisma, { email: 'profile-doc@test.local', specialty_id: specialty.specialty_id });
    const token = await login(request, ctx.app, 'profile-doc@test.local');

    const res = await request(ctx.app).get('/api/auth/me').set(bearer(token));

    assert.equal(res.status, 200);
    assert.equal(res.body.email, 'profile-doc@test.local');
    assert.equal(res.body.role, 'Doctor');
    assert.equal(res.body.specialty_name, 'Cardiology');
    assert.equal(res.body.is_bookable, true);
    assert.equal('password_hash' in res.body, false);
  });
});

describe('authentication and role-based authorization', () => {
  it('GET /api/health is public', async () => {
    const res = await request(ctx.app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
  });

  it('blocks a request without a token (401)', async () => {
    const res = await request(ctx.app).get('/api/specialties');
    assert.equal(res.status, 401);
    assert.equal(res.body.error, 'UNAUTHORIZED');
  });

  it('blocks a malformed or forged token (401)', async () => {
    const res = await request(ctx.app).get('/api/specialties').set(bearer('not.a.jwt'));
    assert.equal(res.status, 401);
  });

  it('forbids a patient from admin and doctor endpoints (403)', async () => {
    await createPatient(ctx.prisma);
    const token = await login(request, ctx.app, 'patient@test.local');
    assert.equal((await request(ctx.app).get('/api/admin/bookings').set(bearer(token))).status, 403);
    assert.equal((await request(ctx.app).get('/api/doctor/schedule').set(bearer(token))).status, 403);
  });

  it('forbids admin and doctor from patient booking endpoints (403)', async () => {
    const specialty = await createSpecialty(ctx.prisma);
    await createAdmin(ctx.prisma);
    await createDoctor(ctx.prisma, { specialty_id: specialty.specialty_id });
    for (const email of ['admin@test.local', 'doctor@test.local']) {
      const token = await login(request, ctx.app, email);
      assert.equal((await request(ctx.app).get('/api/bookings/my').set(bearer(token))).status, 403);
    }
  });

  it('lets the administrator reach admin endpoints (200)', async () => {
    await createAdmin(ctx.prisma);
    const token = await login(request, ctx.app, 'admin@test.local');
    const res = await request(ctx.app).get('/api/admin/bookings').set(bearer(token));
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { bookings: [] });
  });

  it('answers unknown routes with a JSON 404', async () => {
    const res = await request(ctx.app).get('/api/nope');
    assert.equal(res.status, 404);
    assert.equal(res.body.error, 'ROUTE_NOT_FOUND');
  });
});
