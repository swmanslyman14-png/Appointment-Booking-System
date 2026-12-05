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
  createSlotRow,
  createSpecialty,
  login,
  resetDatabase,
  slotTimes,
} from '../helpers/testApp.js';

let ctx;
let adminToken;
let specialty;

const admin = {
  get: (url) => request(ctx.app).get(url).set(bearer(adminToken)),
  post: (url, body) => request(ctx.app).post(url).set(bearer(adminToken)).send(body),
  put: (url, body) => request(ctx.app).put(url).set(bearer(adminToken)).send(body),
  delete: (url) => request(ctx.app).delete(url).set(bearer(adminToken)),
};

before(async () => {
  ctx = await bootstrap();
});
after(() => ctx.prisma.$disconnect());
beforeEach(async () => {
  await resetDatabase(ctx.prisma);
  specialty = await createSpecialty(ctx.prisma);
  await createAdmin(ctx.prisma);
  adminToken = await login(request, ctx.app, 'admin@test.local');
});

describe('doctor management (FR-10, FR-11)', () => {
  const newDoctor = () => ({
    full_name: 'Dr New',
    email: 'new.doctor@test.local',
    password: PASSWORD,
    specialty_id: specialty.specialty_id,
  });

  it('creates a doctor account that can log in, then lists them for patients', async () => {
    const res = await admin.post('/api/admin/doctors', newDoctor());
    assert.equal(res.status, 201);
    const token = await login(request, ctx.app, 'new.doctor@test.local');
    assert.ok(token);

    await createPatient(ctx.prisma);
    const patientToken = await login(request, ctx.app, 'patient@test.local');
    const list = await request(ctx.app).get('/api/doctors').set(bearer(patientToken));
    assert.deepEqual(list.body.doctors.map((d) => d.doctor_id), [res.body.doctor_id]);
  });

  it('filters doctors by specialty', async () => {
    const other = await createSpecialty(ctx.prisma, 'Dermatology');
    await createDoctor(ctx.prisma, { email: 'a@test.local', specialty_id: specialty.specialty_id });
    const derm = await createDoctor(ctx.prisma, { email: 'b@test.local', specialty_id: other.specialty_id });
    const res = await admin.get(`/api/doctors?specialty_id=${other.specialty_id}`);
    assert.deepEqual(res.body.doctors.map((d) => d.doctor_id), [derm.doctor_id]);
  });

  it('rejects an unknown specialty (400) and a duplicate email (409)', async () => {
    const bad = await admin.post('/api/admin/doctors', { ...newDoctor(), specialty_id: 9999 });
    assert.equal(bad.status, 400);
    await admin.post('/api/admin/doctors', newDoctor());
    const dup = await admin.post('/api/admin/doctors', newDoctor());
    assert.equal(dup.status, 409);
    assert.equal(dup.body.error, 'EMAIL_EXISTS');
  });

  it('updates a doctor\'s name and specialty (PUT)', async () => {
    const other = await createSpecialty(ctx.prisma, 'Dermatology');
    const doctor = await createDoctor(ctx.prisma, { specialty_id: specialty.specialty_id });
    const res = await admin.put(`/api/admin/doctors/${doctor.doctor_id}`, {
      full_name: 'Dr Renamed',
      specialty_id: other.specialty_id,
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.full_name, 'Dr Renamed');
    assert.equal(res.body.specialty.specialty_name, 'Dermatology');
    const row = await ctx.prisma.doctor.findUnique({
      where: { doctor_id: doctor.doctor_id },
      include: { user: true },
    });
    assert.equal(row.user.full_name, 'Dr Renamed');
  });

  it('rejects an empty doctor update (400) and an unknown doctor (404)', async () => {
    const doctor = await createDoctor(ctx.prisma, { specialty_id: specialty.specialty_id });
    assert.equal((await admin.put(`/api/admin/doctors/${doctor.doctor_id}`, {})).status, 400);
    assert.equal((await admin.put('/api/admin/doctors/424242', { full_name: 'Dr Nobody' })).status, 404);
  });

  it('removes a doctor from booking but keeps the history (soft delete)', async () => {
    const doctor = await createDoctor(ctx.prisma, { specialty_id: specialty.specialty_id });
    const res = await admin.delete(`/api/admin/doctors/${doctor.doctor_id}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.is_bookable, false);
    const row = await ctx.prisma.doctor.findUnique({ where: { doctor_id: doctor.doctor_id } });
    assert.equal(row.is_bookable, false);
    assert.equal((await admin.get('/api/doctors')).body.doctors.length, 0);
  });

  it('refuses to remove a doctor with future active bookings (409 DOCTOR_HAS_BOOKINGS)', async () => {
    const doctor = await createDoctor(ctx.prisma, { specialty_id: specialty.specialty_id });
    const patient = await createPatient(ctx.prisma);
    const slot = await createSlotRow(ctx.prisma, { doctor_id: doctor.doctor_id });
    const token = await login(request, ctx.app, 'patient@test.local');
    await request(ctx.app).post('/api/bookings').set(bearer(token)).send({ slot_id: slot.slot_id });
    assert.ok(patient.patient_id);
    const res = await admin.delete(`/api/admin/doctors/${doctor.doctor_id}`);
    assert.equal(res.status, 409);
    assert.equal(res.body.error, 'DOCTOR_HAS_BOOKINGS');
  });

  it('answers 404 for an unknown doctor', async () => {
    assert.equal((await admin.delete('/api/admin/doctors/424242')).status, 404);
  });
});

describe('slot management lifecycle (FR-12, FR-13, FR-14)', () => {
  let doctor;
  beforeEach(async () => {
    doctor = await createDoctor(ctx.prisma, { specialty_id: specialty.specialty_id });
  });

  const rowOf = (slot_id) => ctx.prisma.appointmentSlot.findUnique({ where: { slot_id } });

  it('create -> read -> update -> delete', async () => {
    const created = await admin.post('/api/admin/slots', { doctor_id: doctor.doctor_id, ...slotTimes(0) });
    assert.equal(created.status, 201);
    assert.equal(created.body.status, 'Available');

    await createPatient(ctx.prisma);
    const patientToken = await login(request, ctx.app, 'patient@test.local');
    const read = await request(ctx.app)
      .get(`/api/doctors/${doctor.doctor_id}/slots`)
      .set(bearer(patientToken));
    assert.deepEqual(read.body.slots.map((s) => s.slot_id), [created.body.slot_id]);

    const moved = slotTimes(120);
    const updated = await admin.put(`/api/admin/slots/${created.body.slot_id}`, moved);
    assert.equal(updated.status, 200);
    assert.equal(updated.body.slot_id, created.body.slot_id, 'unbooked slot is edited in place');
    assert.equal((await rowOf(created.body.slot_id)).start_time.toISOString(), moved.start_time);

    const removed = await admin.delete(`/api/admin/slots/${created.body.slot_id}`);
    assert.deepEqual(removed.body, { slot_id: created.body.slot_id, result: 'deleted' });
    assert.equal(await rowOf(created.body.slot_id), null);
  });

  it('rejects overlapping slots but allows back-to-back ones (409 SLOT_OVERLAP)', async () => {
    await admin.post('/api/admin/slots', { doctor_id: doctor.doctor_id, ...slotTimes(0, 30) });
    const overlap = await admin.post('/api/admin/slots', { doctor_id: doctor.doctor_id, ...slotTimes(15, 30) });
    assert.equal(overlap.status, 409);
    assert.equal(overlap.body.error, 'SLOT_OVERLAP');
    const adjacent = await admin.post('/api/admin/slots', { doctor_id: doctor.doctor_id, ...slotTimes(30, 30) });
    assert.equal(adjacent.status, 201);
  });

  it('allows the same time for two different doctors', async () => {
    const other = await createDoctor(ctx.prisma, {
      email: 'second@test.local',
      specialty_id: specialty.specialty_id,
    });
    const a = await admin.post('/api/admin/slots', { doctor_id: doctor.doctor_id, ...slotTimes(0) });
    const b = await admin.post('/api/admin/slots', { doctor_id: other.doctor_id, ...slotTimes(0) });
    assert.equal(a.status, 201);
    assert.equal(b.status, 201);
  });

  it('lets only one of several simultaneous overlapping creates succeed', async () => {
    const responses = await Promise.all(
      Array.from({ length: 6 }, () =>
        admin.post('/api/admin/slots', { doctor_id: doctor.doctor_id, ...slotTimes(0) })
      )
    );
    const statuses = responses.map((res) => res.status);
    assert.equal(statuses.filter((s) => s === 201).length, 1, `statuses: ${statuses}`);
    for (const res of responses.filter((r) => r.status !== 201)) {
      assert.equal(res.status, 409);
      assert.equal(res.body.error, 'SLOT_OVERLAP');
    }
    assert.equal(await ctx.prisma.appointmentSlot.count({ where: { doctor_id: doctor.doctor_id } }), 1);
  });

  it('validates the payload: past start, end before start, non-admin', async () => {
    const past = slotTimes(-60 * 24 * 3, 30);
    assert.equal((await admin.post('/api/admin/slots', { doctor_id: doctor.doctor_id, ...past })).status, 400);
    const { start_time, end_time } = slotTimes(0);
    const inverted = await admin.post('/api/admin/slots', {
      doctor_id: doctor.doctor_id,
      start_time: end_time,
      end_time: start_time,
    });
    assert.equal(inverted.status, 400);
    await createPatient(ctx.prisma);
    const patientToken = await login(request, ctx.app, 'patient@test.local');
    const forbidden = await request(ctx.app)
      .post('/api/admin/slots')
      .set(bearer(patientToken))
      .send({ doctor_id: doctor.doctor_id, ...slotTimes(0) });
    assert.equal(forbidden.status, 403);
  });

  it('refuses to edit or delete a slot that has an active booking (409)', async () => {
    const slot = await createSlotRow(ctx.prisma, { doctor_id: doctor.doctor_id });
    await createPatient(ctx.prisma);
    const token = await login(request, ctx.app, 'patient@test.local');
    await request(ctx.app).post('/api/bookings').set(bearer(token)).send({ slot_id: slot.slot_id });
    const edit = await admin.put(`/api/admin/slots/${slot.slot_id}`, slotTimes(300));
    assert.equal(edit.status, 409);
    assert.equal(edit.body.error, 'SLOT_HAS_ACTIVE_BOOKING');
    const remove = await admin.delete(`/api/admin/slots/${slot.slot_id}`);
    assert.equal(remove.status, 409);
    assert.equal(remove.body.error, 'SLOT_HAS_ACTIVE_BOOKING');
  });

  it('editing a slot with cancelled history disables the old one and creates a replacement (UC-13)', async () => {
    const slot = await createSlotRow(ctx.prisma, { doctor_id: doctor.doctor_id, offsetMinutes: 0, durationMinutes: 60 });
    await createPatient(ctx.prisma);
    const token = await login(request, ctx.app, 'patient@test.local');
    const booked = await request(ctx.app).post('/api/bookings').set(bearer(token)).send({ slot_id: slot.slot_id });
    await request(ctx.app).patch(`/api/bookings/${booked.body.booking_id}/cancel`).set(bearer(token));

    // The new time deliberately OVERLAPS the old (now disabled) one: this only works because
    // the exclusion constraint ignores non-Available rows and the old row is disabled first.
    const res = await admin.put(`/api/admin/slots/${slot.slot_id}`, slotTimes(15, 30));
    assert.equal(res.status, 200);
    assert.notEqual(res.body.slot_id, slot.slot_id);
    assert.equal(res.body.status, 'Available');

    assert.equal((await rowOf(slot.slot_id)).status, 'Disabled');
    const history = await ctx.prisma.booking.findMany({ where: { slot_id: slot.slot_id } });
    assert.equal(history.length, 1, 'cancelled booking stays attached to the old slot');

    const visible = await request(ctx.app).get(`/api/doctors/${doctor.doctor_id}/slots`).set(bearer(token));
    assert.deepEqual(visible.body.slots.map((s) => s.slot_id), [res.body.slot_id]);

    // A disabled slot can no longer be edited.
    const again = await admin.put(`/api/admin/slots/${slot.slot_id}`, slotTimes(500));
    assert.equal(again.status, 409);
    assert.equal(again.body.error, 'SLOT_NOT_EDITABLE');
  });

  it('deleting a slot with cancelled history disables it instead of deleting', async () => {
    const slot = await createSlotRow(ctx.prisma, { doctor_id: doctor.doctor_id });
    await createPatient(ctx.prisma);
    const token = await login(request, ctx.app, 'patient@test.local');
    const booked = await request(ctx.app).post('/api/bookings').set(bearer(token)).send({ slot_id: slot.slot_id });
    await request(ctx.app).patch(`/api/bookings/${booked.body.booking_id}/cancel`).set(bearer(token));
    const res = await admin.delete(`/api/admin/slots/${slot.slot_id}`);
    assert.deepEqual(res.body, { slot_id: slot.slot_id, result: 'disabled' });
    assert.equal((await rowOf(slot.slot_id)).status, 'Disabled');
  });

  it('lists every booking with patient and doctor details for the administrator (FR-15)', async () => {
    const slot = await createSlotRow(ctx.prisma, { doctor_id: doctor.doctor_id });
    await createPatient(ctx.prisma);
    const token = await login(request, ctx.app, 'patient@test.local');
    await request(ctx.app).post('/api/bookings').set(bearer(token)).send({ slot_id: slot.slot_id });
    const res = await admin.get('/api/admin/bookings');
    assert.equal(res.status, 200);
    assert.equal(res.body.bookings.length, 1);
    assert.equal(res.body.bookings[0].patient.email, 'patient@test.local');
    assert.equal(res.body.bookings[0].doctor.doctor_id, doctor.doctor_id);
  });
});
