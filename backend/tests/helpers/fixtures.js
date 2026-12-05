import { BOOKING_STATUS, SLOT_STATUS } from '../../src/constants.js';

export const NOW = new Date('2030-06-01T08:00:00.000Z');
export const fixedClock = (date = NOW) => Object.freeze({ now: () => new Date(date) });

const minutes = (base, offset) => new Date(base.getTime() + offset * 60_000);
export const inMinutes = (offset, base = NOW) => minutes(base, offset);

export const makeSlot = (overrides = {}) => ({
  slot_id: 10,
  doctor_id: 1,
  start_time: inMinutes(60),
  end_time: inMinutes(90),
  status: SLOT_STATUS.AVAILABLE,
  doctor: { doctor_id: 1, is_bookable: true },
  bookings: [],
  ...overrides,
});

export const makeBooking = (overrides = {}) => ({
  booking_id: 100,
  patient_id: 5,
  slot_id: 10,
  status: BOOKING_STATUS.ACTIVE,
  slot: makeSlot(),
  ...overrides,
});

/** Runs the unit of work directly with the supplied fake repositories (no database). */
export const fakeTransactions = (repos) => ({ run: async (work) => work(repos) });

/** Awaits a promise expected to reject and returns the error. */
export async function rejection(promise) {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('Expected the promise to reject, but it resolved');
}
