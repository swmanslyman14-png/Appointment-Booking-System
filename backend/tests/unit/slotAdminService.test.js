import assert from 'node:assert/strict';
import { describe, it, mock } from 'node:test';
import { BOOKING_STATUS, ERROR_CODES, SLOT_STATUS } from '../../src/constants.js';
import { ExclusionViolationError } from '../../src/errors/index.js';
import { SlotPolicy } from '../../src/policies/SlotPolicy.js';
import { SlotAdminService } from '../../src/services/SlotAdminService.js';
import { fakeTransactions, fixedClock, inMinutes, makeSlot, rejection } from '../helpers/fixtures.js';

function build({ slot = makeSlot(), doctor = { doctor_id: 1, is_bookable: true }, overlaps = [], createImpl } = {}) {
  const repos = {
    doctors: {
      findById: mock.fn(async () => doctor),
      lockById: mock.fn(async () => []),
    },
    slots: {
      findById: mock.fn(async () => slot),
      findOverlapping: mock.fn(async () => overlaps),
      create: mock.fn(createImpl ?? (async (data) => ({ slot_id: 77, status: SLOT_STATUS.AVAILABLE, ...data }))),
      update: mock.fn(async (id, data) => ({ ...slot, ...data })),
      delete: mock.fn(async () => ({})),
    },
  };
  const service = new SlotAdminService({
    transactions: fakeTransactions(repos),
    policy: new SlotPolicy(fixedClock()),
  });
  return { service, repos };
}

const range = { start_time: inMinutes(300), end_time: inMinutes(330) };

describe('SlotAdminService.create', () => {
  it('creates a slot when there is no overlap', async () => {
    const { service, repos } = build();
    const result = await service.create({ doctor_id: 1, ...range });
    assert.deepEqual(result, { slot_id: 77, status: SLOT_STATUS.AVAILABLE });
    assert.equal(repos.slots.create.mock.callCount(), 1);
  });

  it('locks the doctor BEFORE checking for overlaps (prevents exclusion-constraint deadlocks)', async () => {
    const { service, repos } = build();
    const order = [];
    repos.doctors.lockById.mock.mockImplementation(async () => order.push('lock'));
    repos.slots.findOverlapping.mock.mockImplementation(async () => {
      order.push('check');
      return [];
    });
    repos.slots.create.mock.mockImplementation(async (data) => {
      order.push('insert');
      return { slot_id: 77, status: SLOT_STATUS.AVAILABLE, ...data };
    });
    await service.create({ doctor_id: 1, ...range });
    assert.deepEqual(order, ['lock', 'check', 'insert']);
    assert.equal(repos.doctors.lockById.mock.calls[0].arguments[0], 1);
  });

  it('rejects an overlapping slot with SLOT_OVERLAP before inserting', async () => {
    const { service, repos } = build({ overlaps: [makeSlot()] });
    const error = await rejection(service.create({ doctor_id: 1, ...range }));
    assert.equal(error.code, ERROR_CODES.SLOT_OVERLAP);
    assert.equal(repos.slots.create.mock.callCount(), 0);
  });

  it('maps a database exclusion violation (concurrent insert) to SLOT_OVERLAP', async () => {
    const { service } = build({
      createImpl: async () => {
        throw new ExclusionViolationError('ex_slots_no_overlap');
      },
    });
    const error = await rejection(service.create({ doctor_id: 1, ...range }));
    assert.equal(error.status, 409);
    assert.equal(error.code, ERROR_CODES.SLOT_OVERLAP);
  });

  it('rejects an unknown doctor and a non-bookable doctor', async () => {
    const missing = await rejection(build({ doctor: null }).service.create({ doctor_id: 9, ...range }));
    assert.equal(missing.code, ERROR_CODES.DOCTOR_NOT_FOUND);
    const removed = await rejection(
      build({ doctor: { doctor_id: 1, is_bookable: false } }).service.create({ doctor_id: 1, ...range })
    );
    assert.equal(removed.code, ERROR_CODES.DOCTOR_NOT_BOOKABLE);
  });

  it('validates the time range first', async () => {
    const { service, repos } = build();
    const error = await rejection(
      service.create({ doctor_id: 1, start_time: inMinutes(60), end_time: inMinutes(30) })
    );
    assert.equal(error.code, ERROR_CODES.VALIDATION_ERROR);
    assert.equal(repos.doctors.findById.mock.callCount(), 0);
  });
});

describe('SlotAdminService.update', () => {
  it('rewrites an unbooked slot in place', async () => {
    const { service, repos } = build();
    const result = await service.update(10, range);
    assert.equal(result.slot_id, 10);
    assert.equal(repos.slots.update.mock.callCount(), 1);
    assert.equal(repos.slots.create.mock.callCount(), 0);
  });

  it('disables the old slot FIRST and then creates the replacement when it has history', async () => {
    const slot = makeSlot({ bookings: [{ status: BOOKING_STATUS.CANCELLED }] });
    const { service, repos } = build({ slot });
    const order = [];
    repos.slots.update.mock.mockImplementation(async (id, data) => {
      order.push(`update:${data.status}`);
      return { ...slot, ...data };
    });
    repos.slots.create.mock.mockImplementation(async (data) => {
      order.push('create');
      return { slot_id: 77, status: SLOT_STATUS.AVAILABLE, ...data };
    });
    const result = await service.update(10, range);
    // Order matters: the exclusion constraint only ignores the old row once it is Disabled.
    assert.deepEqual(order, ['update:Disabled', 'create']);
    assert.equal(result.slot_id, 77);
  });

  it('takes the doctor lock and re-reads the slot before editing', async () => {
    const { service, repos } = build();
    await service.update(10, range);
    assert.equal(repos.doctors.lockById.mock.callCount(), 1);
    assert.equal(repos.slots.findById.mock.callCount(), 2, 'probe + re-read under the lock');
  });

  it('ignores the slot being edited when looking for overlaps', async () => {
    const { service, repos } = build();
    await service.update(10, range);
    assert.equal(repos.slots.findOverlapping.mock.calls[0].arguments[0].excludeSlotId, 10);
  });

  it('refuses to edit a slot with an active booking', async () => {
    const slot = makeSlot({ bookings: [{ status: BOOKING_STATUS.ACTIVE }] });
    const error = await rejection(build({ slot }).service.update(10, range));
    assert.equal(error.code, ERROR_CODES.SLOT_HAS_ACTIVE_BOOKING);
  });

  it('reports an unknown slot as 404', async () => {
    const error = await rejection(build({ slot: null }).service.update(10, range));
    assert.equal(error.status, 404);
  });
});

describe('SlotAdminService.remove', () => {
  it('hard-deletes a slot that never had bookings', async () => {
    const { service, repos } = build();
    assert.deepEqual(await service.remove(10), { slot_id: 10, result: 'deleted' });
    assert.equal(repos.slots.delete.mock.callCount(), 1);
  });

  it('disables (keeps) a slot with only cancelled history', async () => {
    const slot = makeSlot({ bookings: [{ status: BOOKING_STATUS.CANCELLED }] });
    const { service, repos } = build({ slot });
    assert.deepEqual(await service.remove(10), { slot_id: 10, result: 'disabled' });
    assert.equal(repos.slots.delete.mock.callCount(), 0);
  });

  it('refuses to remove a slot with an active booking', async () => {
    const slot = makeSlot({ bookings: [{ status: BOOKING_STATUS.ACTIVE }] });
    const error = await rejection(build({ slot }).service.remove(10));
    assert.equal(error.code, ERROR_CODES.SLOT_HAS_ACTIVE_BOOKING);
  });

  it('reports an unknown slot as SLOT_NOT_FOUND', async () => {
    const error = await rejection(build({ slot: null }).service.remove(10));
    assert.equal(error.code, ERROR_CODES.SLOT_NOT_FOUND);
  });
});
