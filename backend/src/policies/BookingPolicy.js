import { BOOKING_STATUS, ERROR_CODES, SLOT_STATUS } from '../constants.js';
import { ConflictError, NotFoundError } from '../errors/index.js';

/** Pure business rules for bookings (BR-03, BR-04, BR-05); no I/O, easy to unit test. */
export class BookingPolicy {
  constructor(clock) {
    this.clock = clock;
  }

  assertSlotExists(slot) {
    if (!slot) throw new NotFoundError(ERROR_CODES.SLOT_NOT_FOUND, 'Slot not found');
  }

  assertSlotBookable(slot) {
    this.assertSlotExists(slot);
    if (new Date(slot.start_time) <= this.clock.now()) {
      throw new ConflictError(ERROR_CODES.SLOT_IN_PAST, 'Past slots cannot be booked');
    }
    const taken = slot.bookings.some((booking) => booking.status === BOOKING_STATUS.ACTIVE);
    if (slot.status !== SLOT_STATUS.AVAILABLE || taken) {
      throw new ConflictError(
        ERROR_CODES.SLOT_NOT_AVAILABLE,
        'This slot is not available, please choose another'
      );
    }
    if (!slot.doctor.is_bookable) {
      throw new ConflictError(ERROR_CODES.DOCTOR_NOT_BOOKABLE, 'This doctor is not bookable');
    }
  }

  assertCancellable(booking, patientId) {
    // Another patient's booking is reported as missing so ids cannot be probed.
    if (!booking || booking.patient_id !== patientId) {
      throw new NotFoundError(ERROR_CODES.BOOKING_NOT_FOUND, 'Booking not found');
    }
    if (booking.status !== BOOKING_STATUS.ACTIVE) {
      throw new ConflictError(ERROR_CODES.BOOKING_NOT_CANCELLABLE, 'Booking is already cancelled');
    }
    if (new Date(booking.slot.start_time) <= this.clock.now()) {
      throw new ConflictError(
        ERROR_CODES.BOOKING_ALREADY_STARTED,
        'An appointment that has started cannot be cancelled'
      );
    }
  }
}
