import assert from 'node:assert/strict';
import { describe, it, mock } from 'node:test';
import { ERROR_CODES } from '../../src/constants.js';
import { AdminDoctorService } from '../../src/services/AdminDoctorService.js';
import { updateDoctorSchema } from '../../src/validators/schemas.js';
import { fakeTransactions, fixedClock, rejection } from '../helpers/fixtures.js';

function build({ doctor = { doctor_id: 1, user_id: 9 }, specialty = { specialty_id: 2 } } = {}) {
  const profile = {
    doctor_id: 1,
    user: { full_name: 'Dr Updated' },
    specialty: { specialty_id: 2, specialty_name: 'Dermatology' },
  };
  const repos = {
    doctors: {
      findById: mock.fn(async () => (doctor ? { ...doctor, ...profile } : null)),
      updateSpecialty: mock.fn(async () => ({})),
    },
    specialties: { findById: mock.fn(async () => specialty) },
    users: { updateFullName: mock.fn(async () => ({})) },
  };
  const service = new AdminDoctorService({
    repos,
    transactions: fakeTransactions(repos),
    passwords: {},
    clock: fixedClock(),
  });
  return { service, repos };
}

describe('AdminDoctorService.updateDoctor', () => {
  it('updates name (on the user account) and specialty, and returns the presented doctor', async () => {
    const { service, repos } = build();
    const result = await service.updateDoctor(1, { full_name: 'Dr Updated', specialty_id: 2 });
    assert.deepEqual(repos.users.updateFullName.mock.calls[0].arguments, [9, 'Dr Updated']);
    assert.deepEqual(repos.doctors.updateSpecialty.mock.calls[0].arguments, [1, 2]);
    assert.equal(result.full_name, 'Dr Updated');
    assert.equal(result.specialty.specialty_name, 'Dermatology');
  });

  it('touches only the supplied fields', async () => {
    const { service, repos } = build();
    await service.updateDoctor(1, { full_name: 'Only Name' });
    assert.equal(repos.doctors.updateSpecialty.mock.callCount(), 0);
    assert.equal(repos.users.updateFullName.mock.callCount(), 1);
  });

  it('reports an unknown doctor as DOCTOR_NOT_FOUND (404)', async () => {
    const error = await rejection(build({ doctor: null }).service.updateDoctor(1, { full_name: 'X Y' }));
    assert.equal(error.status, 404);
    assert.equal(error.code, ERROR_CODES.DOCTOR_NOT_FOUND);
  });

  it('rejects an unknown specialty (400) without writing anything', async () => {
    const { service, repos } = build({ specialty: null });
    const error = await rejection(service.updateDoctor(1, { full_name: 'Dr X', specialty_id: 99 }));
    assert.equal(error.code, ERROR_CODES.VALIDATION_ERROR);
    assert.equal(repos.users.updateFullName.mock.callCount(), 0);
  });
});

describe('updateDoctorSchema', () => {
  it('requires at least one field', () => {
    assert.equal(updateDoctorSchema.safeParse({}).success, false);
    assert.equal(updateDoctorSchema.safeParse({ specialty_id: '3' }).success, true);
    assert.equal(updateDoctorSchema.safeParse({ full_name: 'A' }).success, false);
  });
});
