import assert from 'node:assert/strict';
import { describe, it, mock } from 'node:test';
import { BOOKING_STATUS, BOOKING_TYPE, ERROR_CODES } from '../../src/constants.js';
import { UniqueViolationError } from '../../src/errors/index.js';
import { BookingFactory } from '../../src/patterns/BookingFactory.js';
import { BookingPolicy } from '../../src/policies/BookingPolicy.js';
import { BookingService } from '../../src/services/BookingService.js';
import {
  fakeTransactions,
  fixedClock,
  inMinutes,
  makeBooking,
  makeSlot,
  rejection,
} from '../helpers/fixtures.js';

const USER = { userId: 7, patientId: 5 };

function build({ slot = makeSlot(), createImpl, booking, overlap = null } = {}) {
  const repos = {
    patients: { lockById: mock.fn(async () => []) },
    slots: { findById: mock.fn(async () => slot) },
    bookings: {
      create: mock.fn(
        createImpl ?? (async (data) => ({ booking_id: 100, ...data }))
      ),
      findById: mock.fn(async () => booking),
      findActiveOverlapForPatient: mock.fn(async () => overlap),
      updateStatus: mock.fn(async () => ({})),
      findByPatient: mock.fn(async () => []),
    },
  };
  const service = new BookingService({
    repos,
    transactions: fakeTransactions(repos),
    policy: new BookingPolicy(fixedClock()),
    bookingFactory: new BookingFactory(),
  });
  return { service, repos };
}

describe('BookingService.book', () => {
  it('creates an Active Normal booking through the factory', async () => {
    const { service, repos } = build();
    const result = await service.book(USER, 10);
    assert.deepEqual(result, {
      booking_id: 100,
      slot_id: 10,
      status: BOOKING_STATUS.ACTIVE,
      booking_type: BOOKING_TYPE.NORMAL,
    });
    assert.equal(repos.bookings.create.mock.callCount(), 1);
    assert.equal(repos.bookings.create.mock.calls[0].arguments[0].created_by_user_id, 7);
  });

  it('fails with SLOT_NOT_FOUND and never inserts when the slot is missing', async () => {
    const { service, repos } = build({ slot: null });
    const error = await rejection(service.book(USER, 999));
    assert.equal(error.code, ERROR_CODES.SLOT_NOT_FOUND);
    assert.equal(repos.bookings.create.mock.callCount(), 0);
  });

  it('fails with SLOT_NOT_AVAILABLE when the slot is already booked', async () => {
    const slot = makeSlot({ bookings: [{ status: BOOKING_STATUS.ACTIVE }] });
    const { service, repos } = build({ slot });
    const error = await rejection(service.book(USER, 10));
    assert.equal(error.code, ERROR_CODES.SLOT_NOT_AVAILABLE);
    assert.equal(repos.bookings.create.mock.callCount(), 0);
  });

  it('rejects a booking that overlaps another active booking for the same patient', async () => {
    const { service, repos } = build({ overlap: { booking_id: 55 } });
    const error = await rejection(service.book(USER, 10));

    assert.equal(error.status, 409);
    assert.equal(error.code, ERROR_CODES.PATIENT_APPOINTMENT_OVERLAP);
    assert.equal(repos.patients.lockById.mock.callCount(), 1);
    assert.equal(repos.bookings.create.mock.callCount(), 0);
  });

  it('turns a lost race (unique violation) into a 409 SLOT_NOT_AVAILABLE', async () => {
    const { service } = build({
      createImpl: async () => {
        throw new UniqueViolationError('uq_bookings_one_active_per_slot');
      },
    });
    const error = await rejection(service.book(USER, 10));
    assert.equal(error.status, 409);
    assert.equal(error.code, ERROR_CODES.SLOT_NOT_AVAILABLE);
  });

  it('does not hide unexpected errors', async () => {
    const { service } = build({
      createImpl: async () => {
        throw new Error('connection lost');
      },
    });
    const error = await rejection(service.book(USER, 10));
    assert.equal(error.message, 'connection lost');
  });

  it('runs follow-up extra checks before the booking is created', async () => {
    const { service, repos } = build();
    const extraChecks = mock.fn(async () => {
      throw new Error('blocked by extra check');
    });
    await rejection(
      service.createBooking({
        type: BOOKING_TYPE.FOLLOW_UP,
        patientId: 5,
        slotId: 10,
        creatorUserId: 8,
        extraChecks,
      })
    );
    assert.equal(extraChecks.mock.callCount(), 1);
    assert.equal(repos.bookings.create.mock.callCount(), 0);
  });
});

describe('BookingService.cancel', () => {
  it('marks the booking Cancelled', async () => {
    const booking = makeBooking({ slot: makeSlot({ start_time: inMinutes(120) }) });
    const { service, repos } = build({ booking });
    const result = await service.cancel(USER, 100);
    assert.deepEqual(result, { booking_id: 100, status: BOOKING_STATUS.CANCELLED });
    assert.deepEqual(repos.bookings.updateStatus.mock.calls[0].arguments, [
      100,
      BOOKING_STATUS.CANCELLED,
    ]);
  });

  it('refuses to cancel another patient\'s booking and does not update anything', async () => {
    const { service, repos } = build({ booking: makeBooking({ patient_id: 99 }) });
    const error = await rejection(service.cancel(USER, 100));
    assert.equal(error.code, ERROR_CODES.BOOKING_NOT_FOUND);
    assert.equal(repos.bookings.updateStatus.mock.callCount(), 0);
  });
});
