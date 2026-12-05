import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BOOKING_STATUS, ERROR_CODES, SLOT_STATUS } from '../../src/constants.js';
import { BookingPolicy } from '../../src/policies/BookingPolicy.js';
import { fixedClock, inMinutes, makeBooking, makeSlot } from '../helpers/fixtures.js';

const policy = new BookingPolicy(fixedClock());
const codeOf = (fn) => {
  try {
    fn();
  } catch (error) {
    return error.code;
  }
  return null;
};

describe('BookingPolicy.assertSlotBookable', () => {
  it('accepts a future, available, unbooked slot of a bookable doctor', () => {
    assert.doesNotThrow(() => policy.assertSlotBookable(makeSlot()));
  });

  it('reports a missing slot as SLOT_NOT_FOUND', () => {
    assert.equal(codeOf(() => policy.assertSlotBookable(null)), ERROR_CODES.SLOT_NOT_FOUND);
  });

  it('rejects a slot that already started (SLOT_IN_PAST)', () => {
    const slot = makeSlot({ start_time: inMinutes(-1) });
    assert.equal(codeOf(() => policy.assertSlotBookable(slot)), ERROR_CODES.SLOT_IN_PAST);
  });

  it('rejects a slot starting exactly now', () => {
    const slot = makeSlot({ start_time: inMinutes(0) });
    assert.equal(codeOf(() => policy.assertSlotBookable(slot)), ERROR_CODES.SLOT_IN_PAST);
  });

  it('rejects a slot that has an Active booking', () => {
    const slot = makeSlot({ bookings: [{ status: BOOKING_STATUS.ACTIVE }] });
    assert.equal(codeOf(() => policy.assertSlotBookable(slot)), ERROR_CODES.SLOT_NOT_AVAILABLE);
  });

  it('ignores Cancelled bookings (the slot can be booked again)', () => {
    const slot = makeSlot({ bookings: [{ status: BOOKING_STATUS.CANCELLED }] });
    assert.doesNotThrow(() => policy.assertSlotBookable(slot));
  });

  it('rejects a Disabled slot', () => {
    const slot = makeSlot({ status: SLOT_STATUS.DISABLED });
    assert.equal(codeOf(() => policy.assertSlotBookable(slot)), ERROR_CODES.SLOT_NOT_AVAILABLE);
  });

  it('rejects a slot of a doctor who is no longer bookable', () => {
    const slot = makeSlot({ doctor: { doctor_id: 1, is_bookable: false } });
    assert.equal(codeOf(() => policy.assertSlotBookable(slot)), ERROR_CODES.DOCTOR_NOT_BOOKABLE);
  });
});

describe('BookingPolicy.assertCancellable', () => {
  it('lets the owner cancel an upcoming active booking', () => {
    assert.doesNotThrow(() => policy.assertCancellable(makeBooking(), 5));
  });

  it('hides another patient\'s booking as BOOKING_NOT_FOUND', () => {
    assert.equal(codeOf(() => policy.assertCancellable(makeBooking(), 99)), ERROR_CODES.BOOKING_NOT_FOUND);
  });

  it('reports a missing booking as BOOKING_NOT_FOUND', () => {
    assert.equal(codeOf(() => policy.assertCancellable(null, 5)), ERROR_CODES.BOOKING_NOT_FOUND);
  });

  it('rejects cancelling twice (BOOKING_NOT_CANCELLABLE)', () => {
    const booking = makeBooking({ status: BOOKING_STATUS.CANCELLED });
    assert.equal(codeOf(() => policy.assertCancellable(booking, 5)), ERROR_CODES.BOOKING_NOT_CANCELLABLE);
  });

  it('rejects cancelling an appointment that already started', () => {
    const booking = makeBooking({ slot: makeSlot({ start_time: inMinutes(-5) }) });
    assert.equal(codeOf(() => policy.assertCancellable(booking, 5)), ERROR_CODES.BOOKING_ALREADY_STARTED);
  });
});
