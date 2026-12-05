import { BOOKING_STATUS, BOOKING_TYPE, ERROR_CODES } from '../constants.js';
import { ConflictError, slotConflictFrom } from '../errors/index.js';
import { presentAdminBooking, presentBooking } from '../presenters.js';

export class BookingService {
  constructor({ repos, transactions, policy, bookingFactory }) {
    this.repos = repos;
    this.transactions = transactions;
    this.policy = policy;
    this.bookingFactory = bookingFactory;
  }

  /** Patient booking (FR-07). */
  book(user, slotId) {
    return this.createBooking({
      type: BOOKING_TYPE.NORMAL,
      patientId: user.patientId,
      slotId,
      creatorUserId: user.userId,
    });
  }

  /**
   * Shared booking workflow used by patients and by doctor follow-ups. Runs in one
   * transaction, re-checks availability right before the insert, and relies on the
   * partial unique index to resolve concurrent requests (NFR-06).
   * `extraChecks(slot, repos)` lets a caller add role-specific rules.
   */
  async createBooking({ type, patientId, slotId, creatorUserId, extraChecks }) {
    try {
      const booking = await this.transactions.run(async (repos) => {
        // Locking the patient row makes the overlap check safe when two requests for
        // the same patient arrive concurrently, even when they target different doctors.
        await repos.patients.lockById(patientId);
        const slot = await repos.slots.findById(slotId);
        this.policy.assertSlotExists(slot);
        if (extraChecks) await extraChecks(slot, repos);
        this.policy.assertSlotBookable(slot);
        const overlap = await repos.bookings.findActiveOverlapForPatient(
          patientId,
          slot.start_time,
          slot.end_time
        );
        if (overlap) {
          throw new ConflictError(
            ERROR_CODES.PATIENT_APPOINTMENT_OVERLAP,
            'You already have an active appointment during this time'
          );
        }
        const payload = this.bookingFactory.create(type, { patientId, slotId, creatorUserId });
        return repos.bookings.create(payload);
      });
      return {
        booking_id: booking.booking_id,
        slot_id: booking.slot_id,
        status: booking.status,
        booking_type: booking.booking_type,
      };
    } catch (error) {
      throw slotConflictFrom(error);
    }
  }

  async listMine(user) {
    const bookings = await this.repos.bookings.findByPatient(user.patientId);
    return { bookings: bookings.map(presentBooking) };
  }

  async cancel(user, bookingId) {
    const booking = await this.repos.bookings.findById(bookingId);
    this.policy.assertCancellable(booking, user.patientId);
    await this.repos.bookings.updateStatus(bookingId, BOOKING_STATUS.CANCELLED);
    return { booking_id: bookingId, status: BOOKING_STATUS.CANCELLED };
  }

  async listAll() {
    const bookings = await this.repos.bookings.findAll();
    return { bookings: bookings.map(presentAdminBooking) };
  }
}
