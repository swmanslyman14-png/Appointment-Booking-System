import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BOOKING_STATUS, BOOKING_TYPE } from '../../src/constants.js';
import { BookingFactory } from '../../src/patterns/BookingFactory.js';

const context = { patientId: 5, slotId: 10, creatorUserId: 7 };

describe('BookingFactory (Factory pattern)', () => {
  const factory = new BookingFactory();

  it('builds a Normal booking payload that starts Active', () => {
    assert.deepEqual(factory.create(BOOKING_TYPE.NORMAL, context), {
      patient_id: 5,
      slot_id: 10,
      created_by_user_id: 7,
      status: BOOKING_STATUS.ACTIVE,
      booking_type: 'Normal',
    });
  });

  it('builds a Follow-up booking payload', () => {
    const payload = factory.create(BOOKING_TYPE.FOLLOW_UP, context);
    assert.equal(payload.booking_type, 'Follow-up');
    assert.equal(payload.status, BOOKING_STATUS.ACTIVE);
  });

  it('rejects an unknown booking type', () => {
    assert.throws(() => factory.create('Emergency', context), /Unsupported booking type: Emergency/);
  });

  it('reports every missing context field', () => {
    assert.throws(
      () => factory.create(BOOKING_TYPE.NORMAL, { slotId: 10 }),
      /missing: patientId, creatorUserId/
    );
  });

  it('can be extended with register() without changing existing types', () => {
    const extended = new BookingFactory().register('Telehealth', (ctx) => ({
      ...ctx,
      booking_type: 'Telehealth',
    }));
    assert.equal(extended.create('Telehealth', context).booking_type, 'Telehealth');
    assert.equal(extended.create(BOOKING_TYPE.NORMAL, context).booking_type, 'Normal');
  });
});
