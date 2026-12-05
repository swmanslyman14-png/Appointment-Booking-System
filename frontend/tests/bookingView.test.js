import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { splitBookings } from '../src/pages/patient/bookingView.js';

const NOW = Date.parse('2030-06-01T08:00:00.000Z');
const booking = (booking_id, status, start_time) => ({
  booking_id,
  status,
  slot: { start_time },
});

describe('My bookings views', () => {
  it('keeps only future active appointments in Upcoming', () => {
    const result = splitBookings(
      [
        booking(1, 'Active', '2030-06-01T09:00:00.000Z'),
        booking(2, 'Cancelled', '2030-06-01T10:00:00.000Z'),
        booking(3, 'Active', '2030-05-31T10:00:00.000Z'),
      ],
      NOW
    );

    assert.deepEqual(result.upcoming.map((row) => row.booking_id), [1]);
    assert.deepEqual(result.history.map((row) => row.booking_id), [2, 3]);
  });

  it('retains malformed or missing slot dates in history instead of hiding records', () => {
    const result = splitBookings([booking(4, 'Active', 'invalid')], NOW);
    assert.deepEqual(result.upcoming, []);
    assert.deepEqual(result.history.map((row) => row.booking_id), [4]);
  });
});
