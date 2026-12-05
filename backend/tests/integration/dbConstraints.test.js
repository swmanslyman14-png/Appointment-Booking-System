/**
 * Proves the two raw-SQL rules from the migration really hold in PostgreSQL, and that
 * Prisma reports their violations the way the repository layer expects:
 *   - partial unique index -> PrismaClientKnownRequestError P2002 -> UniqueViolationError
 *   - exclusion constraint -> unknown request error (SQLSTATE 23P01) -> ExclusionViolationError
 */
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { Prisma } from '../../generated/prisma/index.js';
import { ExclusionViolationError, UniqueViolationError } from '../../src/errors/index.js';
import { translateDbError } from '../../src/repositories/dbErrors.js';
import {
  bootstrap,
  createAdmin,
  createDoctor,
  createPatient,
  createSlotRow,
  createSpecialty,
  resetDatabase,
  slotTimes,
} from '../helpers/testApp.js';

let ctx;
let doctor;
let patient;
let admin;

const bookingData = (slot_id, extra = {}) => ({
  patient_id: patient.patient_id,
  slot_id,
  created_by_user_id: admin.user_id,
  ...extra,
});

before(async () => {
  ctx = await bootstrap();
});
after(() => ctx.prisma.$disconnect());
beforeEach(async () => {
  await resetDatabase(ctx.prisma);
  const specialty = await createSpecialty(ctx.prisma);
  admin = await createAdmin(ctx.prisma);
  doctor = await createDoctor(ctx.prisma, { specialty_id: specialty.specialty_id });
  patient = await createPatient(ctx.prisma);
});

describe('uq_bookings_one_active_per_slot (partial unique index)', () => {
  it('rejects a second Active booking for the same slot as P2002 -> UniqueViolationError', async () => {
    const slot = await createSlotRow(ctx.prisma, { doctor_id: doctor.doctor_id });
    await ctx.prisma.booking.create({ data: bookingData(slot.slot_id) });
    await assert.rejects(ctx.prisma.booking.create({ data: bookingData(slot.slot_id) }), (error) => {
      assert.ok(error instanceof Prisma.PrismaClientKnownRequestError);
      assert.equal(error.code, 'P2002');
      assert.ok(translateDbError(error) instanceof UniqueViolationError);
      return true;
    });
  });

  it('does not constrain Cancelled rows: many cancelled + one active is fine', async () => {
    const slot = await createSlotRow(ctx.prisma, { doctor_id: doctor.doctor_id });
    await ctx.prisma.booking.create({ data: bookingData(slot.slot_id, { status: 'Cancelled' }) });
    await ctx.prisma.booking.create({ data: bookingData(slot.slot_id, { status: 'Cancelled' }) });
    await ctx.prisma.booking.create({ data: bookingData(slot.slot_id) });
    assert.equal(await ctx.prisma.booking.count({ where: { slot_id: slot.slot_id } }), 3);
  });

  it('refuses to re-activate a cancelled booking onto an already re-booked slot', async () => {
    const slot = await createSlotRow(ctx.prisma, { doctor_id: doctor.doctor_id });
    const old = await ctx.prisma.booking.create({ data: bookingData(slot.slot_id, { status: 'Cancelled' }) });
    await ctx.prisma.booking.create({ data: bookingData(slot.slot_id) });
    await assert.rejects(
      ctx.prisma.booking.update({ where: { booking_id: old.booking_id }, data: { status: 'Active' } }),
      (error) => translateDbError(error) instanceof UniqueViolationError
    );
  });
});

describe('ex_slots_no_overlap (exclusion constraint WHERE status = Available)', () => {
  const insertSlot = (offsetMinutes, durationMinutes, extra = {}) => {
    const { start, end } = slotTimes(offsetMinutes, durationMinutes);
    return ctx.prisma.appointmentSlot.create({
      data: { doctor_id: doctor.doctor_id, start_time: start, end_time: end, ...extra },
    });
  };

  it('rejects an overlapping Available slot -> ExclusionViolationError', async () => {
    await insertSlot(0, 30);
    await assert.rejects(insertSlot(15, 30), (error) => {
      assert.ok(
        translateDbError(error) instanceof ExclusionViolationError,
        `not translated, got: ${error?.constructor?.name}: ${error?.message}`
      );
      return true;
    });
  });

  it('rejects identical and fully-contained ranges', async () => {
    await insertSlot(0, 60);
    await assert.rejects(insertSlot(0, 60), (e) => translateDbError(e) instanceof ExclusionViolationError);
    await assert.rejects(insertSlot(10, 20), (e) => translateDbError(e) instanceof ExclusionViolationError);
  });

  it('allows back-to-back slots (half-open ranges)', async () => {
    await insertSlot(0, 30);
    await insertSlot(30, 30);
    assert.equal(await ctx.prisma.appointmentSlot.count(), 2);
  });

  it('ignores Disabled slots on both sides', async () => {
    await insertSlot(0, 30, { status: 'Disabled' });
    await insertSlot(0, 30); // overlaps a Disabled row: allowed
    await insertSlot(0, 30, { status: 'Disabled' }); // a Disabled row never conflicts
    assert.equal(await ctx.prisma.appointmentSlot.count(), 3);
  });

  it('disable-then-insert in one transaction works; insert-then-disable does not', async () => {
    const original = await createSlotRow(ctx.prisma, { doctor_id: doctor.doctor_id, offsetMinutes: 0 });
    const { start, end } = slotTimes(10, 20);

    await ctx.prisma.$transaction(async (tx) => {
      await tx.appointmentSlot.update({ where: { slot_id: original.slot_id }, data: { status: 'Disabled' } });
      await tx.appointmentSlot.create({ data: { doctor_id: doctor.doctor_id, start_time: start, end_time: end } });
    });
    assert.equal(await ctx.prisma.appointmentSlot.count({ where: { status: 'Available' } }), 1);

    await assert.rejects(
      ctx.prisma.$transaction(async (tx) => {
        await tx.appointmentSlot.create({ data: { doctor_id: doctor.doctor_id, start_time: start, end_time: end } });
      }),
      (e) => translateDbError(e) instanceof ExclusionViolationError
    );
  });

  it('is per doctor: another doctor may use the same time', async () => {
    const specialty = await createSpecialty(ctx.prisma, 'Dermatology');
    const other = await createDoctor(ctx.prisma, { email: 'other@test.local', specialty_id: specialty.specialty_id });
    await insertSlot(0, 30);
    await createSlotRow(ctx.prisma, { doctor_id: other.doctor_id, offsetMinutes: 0 });
    assert.equal(await ctx.prisma.appointmentSlot.count(), 2);
  });
});

describe('other schema guarantees', () => {
  it('rejects end_time <= start_time at the database level', async () => {
    const { start } = slotTimes(0);
    await assert.rejects(
      ctx.prisma.appointmentSlot.create({
        data: { doctor_id: doctor.doctor_id, start_time: start, end_time: start },
      })
    );
  });

  it('rejects values outside the allowed status/type/role sets (CHECK constraints)', async () => {
    const slot = await createSlotRow(ctx.prisma, { doctor_id: doctor.doctor_id });
    await assert.rejects(ctx.prisma.booking.create({ data: bookingData(slot.slot_id, { status: 'Weird' }) }));
    await assert.rejects(ctx.prisma.booking.create({ data: bookingData(slot.slot_id, { booking_type: 'Nope' }) }));
    await assert.rejects(
      ctx.prisma.user.create({
        data: { full_name: 'X', email: 'x@test.local', password_hash: 'h', role: 'King' },
      })
    );
  });

  it('protects booking history: a slot with bookings cannot be hard-deleted (FK restrict)', async () => {
    const slot = await createSlotRow(ctx.prisma, { doctor_id: doctor.doctor_id });
    await ctx.prisma.booking.create({ data: bookingData(slot.slot_id, { status: 'Cancelled' }) });
    await assert.rejects(ctx.prisma.appointmentSlot.delete({ where: { slot_id: slot.slot_id } }), (error) => {
      assert.equal(error.code, 'P2003');
      return true;
    });
  });

  it('enforces unique emails', async () => {
    await assert.rejects(createPatient(ctx.prisma, 'patient@test.local'), (error) => {
      assert.equal(translateDbError(error) instanceof UniqueViolationError, true);
      return true;
    });
  });
});
