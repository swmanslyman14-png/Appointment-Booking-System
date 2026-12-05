import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ERROR_CODES } from '../../src/constants.js';
import {
  ConflictError,
  ExclusionViolationError,
  UniqueViolationError,
  overlapConflictFrom,
  slotConflictFrom,
} from '../../src/errors/index.js';
import { presentAdminBooking, presentBooking, presentDoctor } from '../../src/presenters.js';
import { toPlain } from '../../src/utils/serialize.js';

describe('toPlain (BigInt -> Number for JSON)', () => {
  it('converts nested BigInts and keeps dates', () => {
    const date = new Date('2030-01-01T00:00:00Z');
    const out = toPlain({ id: 5n, nested: [{ id: 6n }], when: date, name: 'x', none: null });
    assert.deepEqual(out, { id: 5, nested: [{ id: 6 }], when: date, name: 'x', none: null });
    assert.doesNotThrow(() => JSON.stringify(out));
  });
});

describe('domain error translation', () => {
  it('maps UniqueViolationError to 409 SLOT_NOT_AVAILABLE', () => {
    const out = slotConflictFrom(new UniqueViolationError('dup'));
    assert.ok(out instanceof ConflictError);
    assert.equal(out.code, ERROR_CODES.SLOT_NOT_AVAILABLE);
  });

  it('maps ExclusionViolationError to 409 SLOT_OVERLAP', () => {
    assert.equal(overlapConflictFrom(new ExclusionViolationError('x')).code, ERROR_CODES.SLOT_OVERLAP);
  });

  it('passes unrelated errors through untouched', () => {
    const error = new Error('boom');
    assert.equal(slotConflictFrom(error), error);
    assert.equal(overlapConflictFrom(error), error);
  });
});

describe('presenters', () => {
  const slot = {
    slot_id: 1,
    start_time: 's',
    end_time: 'e',
    doctor: { doctor_id: 2, user: { full_name: 'Dr A' }, specialty: { specialty_name: 'Cardiology' } },
  };
  const booking = { booking_id: 3, status: 'Active', booking_type: 'Normal', booking_date: 'd', slot };

  it('presentBooking exposes slot and doctor but no internal ids', () => {
    const out = presentBooking(booking);
    assert.equal(out.doctor.full_name, 'Dr A');
    assert.equal(out.doctor.specialty_name, 'Cardiology');
    assert.equal('created_by_user_id' in out, false);
  });

  it('presentAdminBooking adds the patient but never a password hash', () => {
    const out = presentAdminBooking({
      ...booking,
      patient: { patient_id: 9, user: { full_name: 'P', email: 'p@x', password_hash: 'secret' } },
    });
    assert.deepEqual(out.patient, { patient_id: 9, full_name: 'P', email: 'p@x' });
  });

  it('presentDoctor shapes the specialty', () => {
    const out = presentDoctor({
      doctor_id: 2,
      user: { full_name: 'Dr A' },
      specialty: { specialty_id: 1, specialty_name: 'Cardiology' },
    });
    assert.deepEqual(out.specialty, { specialty_id: 1, specialty_name: 'Cardiology' });
  });
});
