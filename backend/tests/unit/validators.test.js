import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  addDoctorSchema,
  createBookingSchema,
  createSlotSchema,
  doctorsQuerySchema,
  generateSlotsSchema,
  loginSchema,
  registerSchema,
} from '../../src/validators/schemas.js';

describe('registerSchema', () => {
  const valid = { full_name: 'Sam Smith', email: '  Sam@Example.COM ', password: 'abcdefg1' };

  it('normalises the email (trim + lowercase)', () => {
    assert.equal(registerSchema.parse(valid).email, 'sam@example.com');
  });

  for (const [label, password] of [
    ['too short', 'abc1'],
    ['no digit', 'abcdefghi'],
    ['no letter', '12345678'],
    ['longer than bcrypt\'s 72 bytes', `a1${'x'.repeat(80)}`],
    ['Arabic password longer than bcrypt\'s 72 bytes', `ع1${'ب'.repeat(40)}`],
  ]) {
    it(`rejects a password that is ${label}`, () => {
      assert.equal(registerSchema.safeParse({ ...valid, password }).success, false);
    });
  }

  it('accepts a valid Arabic password with Arabic numerals', () => {
    assert.equal(registerSchema.safeParse({ ...valid, password: 'كلمةسر١٢٣٤' }).success, true);
  });

  it('rejects an invalid email and a one-letter name', () => {
    assert.equal(registerSchema.safeParse({ ...valid, email: 'nope' }).success, false);
    assert.equal(registerSchema.safeParse({ ...valid, full_name: 'S' }).success, false);
  });
});

describe('loginSchema', () => {
  it('requires a password but applies no strength rules', () => {
    assert.equal(loginSchema.safeParse({ email: 'a@b.co', password: 'x' }).success, true);
    assert.equal(loginSchema.safeParse({ email: 'a@b.co', password: '' }).success, false);
    assert.equal(loginSchema.safeParse({ email: 'a@b.co', password: 'ع'.repeat(37) }).success, false);
  });
});

describe('id and slot schemas', () => {
  it('coerces numeric strings to positive integers', () => {
    assert.equal(createBookingSchema.parse({ slot_id: '12' }).slot_id, 12);
  });

  it('rejects zero, negatives and decimals', () => {
    for (const slot_id of [0, -1, 1.5, 'abc']) {
      assert.equal(createBookingSchema.safeParse({ slot_id }).success, false);
    }
  });

  it('treats an empty specialty filter as "no filter"', () => {
    assert.equal(doctorsQuerySchema.parse({ specialty_id: '' }).specialty_id, undefined);
    assert.equal(doctorsQuerySchema.parse({ specialty_id: '3' }).specialty_id, 3);
  });

  it('parses ISO date-times with offsets into Date objects', () => {
    const out = createSlotSchema.parse({
      doctor_id: 1,
      start_time: '2030-01-01T10:00:00+02:00',
      end_time: '2030-01-01T10:30:00Z',
    });
    assert.ok(out.start_time instanceof Date);
    assert.equal(out.start_time.toISOString(), '2030-01-01T08:00:00.000Z');
  });

  it('rejects date-times without an offset or non-ISO text', () => {
    for (const start_time of ['2030-01-01T10:00:00', 'tomorrow']) {
      assert.equal(
        createSlotSchema.safeParse({ doctor_id: 1, start_time, end_time: '2030-01-01T10:30:00Z' }).success,
        false
      );
    }
  });

  it('addDoctorSchema reuses the same password rules', () => {
    const base = { full_name: 'Dr X', email: 'x@y.co', specialty_id: 1 };
    assert.equal(addDoctorSchema.safeParse({ ...base, password: 'weak' }).success, false);
    assert.equal(addDoctorSchema.safeParse({ ...base, password: 'Strong123' }).success, true);
  });

  it('validates generateSlotsSchema templates', () => {
    const base = {
      doctor_id: 1,
      start_date: '2030-01-01',
      weeks: 2,
      days_of_week: [4, 0, 0],
      start_time: '09:00',
      end_time: '12:00',
      duration_minutes: 30,
      timezone_offset_minutes: -120,
    };
    assert.deepEqual(generateSlotsSchema.parse(base).days_of_week, [0, 4]);
    assert.equal(generateSlotsSchema.safeParse({ ...base, start_date: '2030-02-31' }).success, false);
    assert.equal(generateSlotsSchema.safeParse({ ...base, end_time: '08:00' }).success, false);
    assert.equal(generateSlotsSchema.safeParse({ ...base, duration_minutes: 240 }).success, false);
    assert.equal(generateSlotsSchema.safeParse({ ...base, days_of_week: [] }).success, false);
  });
});
