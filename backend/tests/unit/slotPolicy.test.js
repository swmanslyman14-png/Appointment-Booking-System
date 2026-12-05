import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BOOKING_STATUS, ERROR_CODES, SLOT_STATUS } from '../../src/constants.js';
import { SlotPolicy } from '../../src/policies/SlotPolicy.js';
import { fixedClock, inMinutes, makeSlot } from '../helpers/fixtures.js';

const policy = new SlotPolicy(fixedClock());
const errorOf = (fn) => {
  try {
    fn();
  } catch (error) {
    return error;
  }
  return null;
};

describe('SlotPolicy.assertValidRange', () => {
  it('accepts a future range', () => {
    assert.doesNotThrow(() => policy.assertValidRange(inMinutes(30), inMinutes(60)));
  });

  it('rejects end <= start with a field-level detail', () => {
    const error = errorOf(() => policy.assertValidRange(inMinutes(60), inMinutes(60)));
    assert.equal(error.code, ERROR_CODES.VALIDATION_ERROR);
    assert.equal(error.details[0].field, 'end_time');
  });

  it('rejects a start in the past', () => {
    const error = errorOf(() => policy.assertValidRange(inMinutes(-30), inMinutes(30)));
    assert.equal(error.code, ERROR_CODES.VALIDATION_ERROR);
    assert.equal(error.details[0].field, 'start_time');
  });
});

describe('SlotPolicy.assertEditable', () => {
  it('accepts an available slot with no active booking', () => {
    assert.doesNotThrow(() => policy.assertEditable(makeSlot()));
  });

  it('accepts a slot whose only bookings were cancelled', () => {
    const slot = makeSlot({ bookings: [{ status: BOOKING_STATUS.CANCELLED }] });
    assert.doesNotThrow(() => policy.assertEditable(slot));
  });

  it('reports a missing slot as SLOT_NOT_FOUND (404)', () => {
    const error = errorOf(() => policy.assertEditable(null));
    assert.equal(error.code, ERROR_CODES.SLOT_NOT_FOUND);
    assert.equal(error.status, 404);
  });

  it('rejects a disabled slot', () => {
    const error = errorOf(() => policy.assertEditable(makeSlot({ status: SLOT_STATUS.DISABLED })));
    assert.equal(error.code, ERROR_CODES.SLOT_NOT_EDITABLE);
  });

  it('rejects a slot that has an active booking', () => {
    const slot = makeSlot({ bookings: [{ status: BOOKING_STATUS.ACTIVE }] });
    assert.equal(errorOf(() => policy.assertEditable(slot)).code, ERROR_CODES.SLOT_HAS_ACTIVE_BOOKING);
  });
});

describe('SlotPolicy.hasActiveBooking', () => {
  it('is true only when at least one booking is Active', () => {
    assert.equal(policy.hasActiveBooking(makeSlot()), false);
    assert.equal(policy.hasActiveBooking(makeSlot({ bookings: [{ status: 'Cancelled' }] })), false);
    assert.equal(
      policy.hasActiveBooking(makeSlot({ bookings: [{ status: 'Cancelled' }, { status: 'Active' }] })),
      true
    );
  });
});
