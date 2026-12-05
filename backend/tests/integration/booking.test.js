import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import request from 'supertest';
import {
  bearer,
  bootstrap,
  createAdmin,
  createDoctor,
  createPatient,
  createSlotRow,
  createSpecialty,
  login,
  resetDatabase,
} from '../helpers/testApp.js';

let ctx;
let doctor;
let patient;
let patientToken;
let doctorToken;

const asPatient = (token = patientToken) => ({
  get: (url) => request(ctx.app).get(url).set(bearer(token)),
  post: (url, body) => request(ctx.app).post(url).set(bearer(token)).send(body),
  patch: (url) => request(ctx.app).patch(url).set(bearer(token)),
});

before(async () => {
  ctx = await bootstrap();
});
after(() => ctx.prisma.$disconnect());
beforeEach(async () => {
  await resetDatabase(ctx.prisma);
  const specialty = await createSpecialty(ctx.prisma);
  await createAdmin(ctx.prisma);
  doctor = await createDoctor(ctx.prisma, { specialty_id: specialty.specialty_id });
  patient = await createPatient(ctx.prisma);
  patientToken = await login(request, ctx.app, 'patient@test.local');
  doctorToken = await login(request, ctx.app, 'doctor@test.local');
});

describe('patient booking lifecycle (browse -> book -> list -> cancel)', () => {
  it('walks the full flow and keeps the slot list consistent', async () => {
    const slot = await createSlotRow(ctx.prisma, { doctor_id: doctor.doctor_id });
    const patientApi = asPatient();

    const doctors = await patientApi.get('/api/doctors');
    assert.equal(doctors.status, 200);
    assert.equal(doctors.body.doctors[0].doctor_id, doctor.doctor_id);
    assert.equal(doctors.body.doctors[0].specialty.specialty_name, 'Cardiology');

    const listed = await patientApi.get(`/api/doctors/${doctor.doctor_id}/slots`);
    assert.deepEqual(listed.body.slots.map((s) => s.slot_id), [slot.slot_id]);

    const booked = await patientApi.post('/api/bookings', { slot_id: slot.slot_id });
    assert.equal(booked.status, 201);
    assert.equal(booked.body.status, 'Active');
    assert.equal(booked.body.booking_type, 'Normal');

    const during = await patientApi.get(`/api/doctors/${doctor.doctor_id}/slots`);
    assert.deepEqual(during.body.slots, [], 'a booked slot must disappear from the list');

    const mine = await patientApi.get('/api/bookings/my');
    assert.equal(mine.body.bookings.length, 1);
    assert.equal(mine.body.bookings[0].slot.slot_id, slot.slot_id);
    assert.equal(mine.body.bookings[0].doctor.specialty_name, 'Cardiology');

    const cancelled = await patientApi.patch(`/api/bookings/${booked.body.booking_id}/cancel`);
    assert.equal(cancelled.status, 200);
    assert.equal(cancelled.body.status, 'Cancelled');

    const relisted = await patientApi.get(`/api/doctors/${doctor.doctor_id}/slots`);
    assert.deepEqual(relisted.body.slots.map((s) => s.slot_id), [slot.slot_id], 'slot is bookable again');

    const again = await patientApi.patch(`/api/bookings/${booked.body.booking_id}/cancel`);
    assert.equal(again.status, 409);
    assert.equal(again.body.error, 'BOOKING_NOT_CANCELLABLE');
  });

  it('rebooking after a cancellation works (history rows do not block the unique index)', async () => {
    const slot = await createSlotRow(ctx.prisma, { doctor_id: doctor.doctor_id });
    const patientApi = asPatient();
    for (let round = 0; round < 3; round += 1) {
      const booked = await patientApi.post('/api/bookings', { slot_id: slot.slot_id });
      assert.equal(booked.status, 201, `round ${round}`);
      await patientApi.patch(`/api/bookings/${booked.body.booking_id}/cancel`);
    }
    const rows = await ctx.prisma.booking.count({ where: { slot_id: slot.slot_id } });
    assert.equal(rows, 3);
  });

  it('refuses a second patient on a booked slot (409 SLOT_NOT_AVAILABLE)', async () => {
    const slot = await createSlotRow(ctx.prisma, { doctor_id: doctor.doctor_id });
    await createPatient(ctx.prisma, 'other@test.local');
    const otherToken = await login(request, ctx.app, 'other@test.local');
    await asPatient().post('/api/bookings', { slot_id: slot.slot_id });
    const res = await asPatient(otherToken).post('/api/bookings', { slot_id: slot.slot_id });
    assert.equal(res.status, 409);
    assert.equal(res.body.error, 'SLOT_NOT_AVAILABLE');
  });

  it('prevents one patient from booking overlapping times with different doctors', async () => {
    const firstSlot = await createSlotRow(ctx.prisma, { doctor_id: doctor.doctor_id });
    const specialty = await createSpecialty(ctx.prisma, 'Dermatology');
    const otherDoctor = await createDoctor(ctx.prisma, {
      email: 'other-doctor@test.local',
      specialty_id: specialty.specialty_id,
    });
    const overlappingSlot = await createSlotRow(ctx.prisma, { doctor_id: otherDoctor.doctor_id });

    assert.equal((await asPatient().post('/api/bookings', { slot_id: firstSlot.slot_id })).status, 201);
    const overlapping = await asPatient().post('/api/bookings', { slot_id: overlappingSlot.slot_id });
    assert.equal(overlapping.status, 409);
    assert.equal(overlapping.body.error, 'PATIENT_APPOINTMENT_OVERLAP');

    await createPatient(ctx.prisma, 'another-patient@test.local');
    const anotherPatientToken = await login(request, ctx.app, 'another-patient@test.local');
    const anotherPatientBooking = await asPatient(anotherPatientToken).post('/api/bookings', {
      slot_id: overlappingSlot.slot_id,
    });
    assert.equal(anotherPatientBooking.status, 201, 'a different patient may book the same time');
  });

  it('serializes simultaneous overlapping booking attempts for the same patient', async () => {
    const firstSlot = await createSlotRow(ctx.prisma, { doctor_id: doctor.doctor_id });
    const specialty = await createSpecialty(ctx.prisma, 'Dermatology');
    const otherDoctor = await createDoctor(ctx.prisma, {
      email: 'parallel-doctor@test.local',
      specialty_id: specialty.specialty_id,
    });
    const secondSlot = await createSlotRow(ctx.prisma, { doctor_id: otherDoctor.doctor_id });

    const responses = await Promise.all([
      asPatient().post('/api/bookings', { slot_id: firstSlot.slot_id }),
      asPatient().post('/api/bookings', { slot_id: secondSlot.slot_id }),
    ]);
    assert.equal(responses.filter((res) => res.status === 201).length, 1);
    assert.equal(
      responses.filter((res) => res.status === 409 && res.body.error === 'PATIENT_APPOINTMENT_OVERLAP').length,
      1
    );
  });

  it('hides another patient\'s booking on cancel (404)', async () => {
    const slot = await createSlotRow(ctx.prisma, { doctor_id: doctor.doctor_id });
    await createPatient(ctx.prisma, 'other@test.local');
    const otherToken = await login(request, ctx.app, 'other@test.local');
    const booked = await asPatient().post('/api/bookings', { slot_id: slot.slot_id });
    const res = await asPatient(otherToken).patch(`/api/bookings/${booked.body.booking_id}/cancel`);
    assert.equal(res.status, 404);
    assert.equal(res.body.error, 'BOOKING_NOT_FOUND');
  });

  it('rejects unknown slots (404), invalid bodies (400) and disabled slots (409)', async () => {
    const patientApi = asPatient();
    assert.equal((await patientApi.post('/api/bookings', { slot_id: 99999 })).status, 404);
    assert.equal((await patientApi.post('/api/bookings', { slot_id: 'abc' })).status, 400);
    const disabled = await createSlotRow(ctx.prisma, { doctor_id: doctor.doctor_id, status: 'Disabled' });
    const res = await patientApi.post('/api/bookings', { slot_id: disabled.slot_id });
    assert.equal(res.status, 409);
    assert.equal(res.body.error, 'SLOT_NOT_AVAILABLE');
  });

  it('rejects slots in the past (409 SLOT_IN_PAST)', async () => {
    const past = await ctx.prisma.appointmentSlot.create({
      data: {
        doctor_id: doctor.doctor_id,
        start_time: new Date(Date.now() - 2 * 3_600_000),
        end_time: new Date(Date.now() - 3_600_000),
      },
    });
    const res = await asPatient().post('/api/bookings', { slot_id: Number(past.slot_id) });
    assert.equal(res.status, 409);
    assert.equal(res.body.error, 'SLOT_IN_PAST');
  });
});

describe('double-booking prevention under concurrency (NFR-06)', () => {
  it('lets exactly one of many simultaneous requests win the slot', async () => {
    const slot = await createSlotRow(ctx.prisma, { doctor_id: doctor.doctor_id });
    const tokens = [];
    for (let i = 0; i < 8; i += 1) {
      await createPatient(ctx.prisma, `racer${i}@test.local`);
      tokens.push(await login(request, ctx.app, `racer${i}@test.local`));
    }

    const responses = await Promise.all(
      tokens.map((token) => asPatient(token).post('/api/bookings', { slot_id: slot.slot_id }))
    );

    const winners = responses.filter((res) => res.status === 201);
    const losers = responses.filter((res) => res.status !== 201);
    assert.equal(winners.length, 1, `statuses: ${responses.map((r) => r.status).join(',')}`);
    assert.equal(losers.length, 7);
    for (const res of losers) {
      assert.equal(res.status, 409);
      assert.equal(res.body.error, 'SLOT_NOT_AVAILABLE');
    }
    const active = await ctx.prisma.booking.count({ where: { slot_id: slot.slot_id, status: 'Active' } });
    assert.equal(active, 1);
  });
});

describe('doctor portal and follow-ups (FR-17, FR-18, BR-10)', () => {
  it('shows the doctor their schedule with the booked patient', async () => {
    const slot = await createSlotRow(ctx.prisma, { doctor_id: doctor.doctor_id });
    await asPatient().post('/api/bookings', { slot_id: slot.slot_id });
    const res = await request(ctx.app).get('/api/doctor/schedule').set(bearer(doctorToken));
    assert.equal(res.status, 200);
    assert.equal(res.body.slots[0].booking.patient.patient_id, patient.patient_id);
    assert.equal(res.body.bookings.length, 1);
  });

  it('books a follow-up for a patient who already has a booking with the doctor', async () => {
    const first = await createSlotRow(ctx.prisma, { doctor_id: doctor.doctor_id });
    const second = await createSlotRow(ctx.prisma, { doctor_id: doctor.doctor_id, offsetMinutes: 60 });
    await asPatient().post('/api/bookings', { slot_id: first.slot_id });

    const patients = await request(ctx.app).get('/api/doctor/patients').set(bearer(doctorToken));
    assert.equal(patients.body.patients[0].patient_id, patient.patient_id);

    const res = await request(ctx.app)
      .post('/api/doctor/followups')
      .set(bearer(doctorToken))
      .send({ patient_id: patient.patient_id, slot_id: second.slot_id });
    assert.equal(res.status, 201);
    assert.equal(res.body.booking_type, 'Follow-up');
  });

  it('allows a follow-up when the patient has only a previous cancelled booking with the doctor', async () => {
    const first = await createSlotRow(ctx.prisma, { doctor_id: doctor.doctor_id });
    const second = await createSlotRow(ctx.prisma, { doctor_id: doctor.doctor_id, offsetMinutes: 60 });
    const initialBooking = await asPatient().post('/api/bookings', { slot_id: first.slot_id });
    await asPatient().patch(`/api/bookings/${initialBooking.body.booking_id}/cancel`);

    const patients = await request(ctx.app).get('/api/doctor/patients').set(bearer(doctorToken));
    assert.equal(patients.body.patients[0].patient_id, patient.patient_id);

    const res = await request(ctx.app)
      .post('/api/doctor/followups')
      .set(bearer(doctorToken))
      .send({ patient_id: patient.patient_id, slot_id: second.slot_id });
    assert.equal(res.status, 201);
    assert.equal(res.body.booking_type, 'Follow-up');
  });

  it('refuses a follow-up for a patient with no booking (403 NO_BOOKING_RELATION)', async () => {
    const slot = await createSlotRow(ctx.prisma, { doctor_id: doctor.doctor_id });
    const res = await request(ctx.app)
      .post('/api/doctor/followups')
      .set(bearer(doctorToken))
      .send({ patient_id: patient.patient_id, slot_id: slot.slot_id });
    assert.equal(res.status, 403);
    assert.equal(res.body.error, 'NO_BOOKING_RELATION');
  });

  it('refuses a follow-up into another doctor\'s slot (403 SLOT_NOT_OWNED)', async () => {
    const mine = await createSlotRow(ctx.prisma, { doctor_id: doctor.doctor_id });
    const specialty = await createSpecialty(ctx.prisma, 'Dermatology');
    const other = await createDoctor(ctx.prisma, { email: 'other.doc@test.local', specialty_id: specialty.specialty_id });
    const foreign = await createSlotRow(ctx.prisma, { doctor_id: other.doctor_id });
    await asPatient().post('/api/bookings', { slot_id: mine.slot_id });
    const res = await request(ctx.app)
      .post('/api/doctor/followups')
      .set(bearer(doctorToken))
      .send({ patient_id: patient.patient_id, slot_id: foreign.slot_id });
    assert.equal(res.status, 403);
    assert.equal(res.body.error, 'SLOT_NOT_OWNED');
  });
});
