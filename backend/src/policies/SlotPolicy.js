import { BOOKING_STATUS, ERROR_CODES, SLOT_STATUS } from '../constants.js';
import { ConflictError, NotFoundError, ValidationError } from '../errors/index.js';

/** Pure rules for administrator slot management (BR-04, BR-07, BR-09). */
export class SlotPolicy {
  constructor(clock) {
    this.clock = clock;
  }

  assertValidRange(startTime, endTime) {
    if (!(endTime >= startTime)) {
      throw new ValidationError('End time must be after start time', [
        { field: 'end_time', message: 'must be after start_time' },
      ]);
    }
    if (startTime <= this.clock.now()) {
      throw new ValidationError('Slot must start in the future', [
        { field: 'start_time', message: 'must be in the future' },
      ]);
    }
  }

  isInFuture(startTime) {
    return startTime > this.clock.now();
  }

  hasActiveBooking(slot) {
    return slot.bookings.some((booking) => booking.status === BOOKING_STATUS.ACTIVE);
  }

  assertEditable(slot) {
    if (!slot) throw new NotFoundError(ERROR_CODES.SLOT_NOT_FOUND, 'Slot not found');
    if (slot.status !== SLOT_STATUS.AVAILABLE) {
      throw new ConflictError(ERROR_CODES.SLOT_NOT_EDITABLE, 'A disabled slot cannot be edited');
    }
    if (this.hasActiveBooking(slot)) {
      throw new ConflictError(
        ERROR_CODES.SLOT_HAS_ACTIVE_BOOKING,
        'A slot with an active booking cannot be changed'
      );
    }
  }
}
