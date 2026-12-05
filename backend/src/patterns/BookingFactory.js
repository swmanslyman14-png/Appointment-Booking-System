import { BOOKING_STATUS, BOOKING_TYPE } from '../constants.js';

const requireFields = (context, fields) => {
  const missing = fields.filter((field) => context[field] == null);
  if (missing.length > 0) throw new Error(`Booking context is missing: ${missing.join(', ')}`);
};

const baseBooking = ({ patientId, slotId, creatorUserId }) => ({
  patient_id: patientId,
  slot_id: slotId,
  created_by_user_id: creatorUserId,
  status: BOOKING_STATUS.ACTIVE,
});

const DEFAULT_BUILDERS = {
  [BOOKING_TYPE.NORMAL]: (context) => {
    requireFields(context, ['patientId', 'slotId', 'creatorUserId']);
    return { ...baseBooking(context), booking_type: BOOKING_TYPE.NORMAL };
  },
  [BOOKING_TYPE.FOLLOW_UP]: (context) => {
    requireFields(context, ['patientId', 'slotId', 'creatorUserId']);
    return { ...baseBooking(context), booking_type: BOOKING_TYPE.FOLLOW_UP };
  },
};

/**
 * Factory pattern: callers ask for a booking by type and never assemble the payload
 * themselves. New types are added with register() without touching existing code.
 */
export class BookingFactory {
  #builders = new Map();

  constructor(builders = DEFAULT_BUILDERS) {
    Object.entries(builders).forEach(([type, builder]) => this.register(type, builder));
  }

  register(type, builder) {
    this.#builders.set(type, builder);
    return this;
  }

  create(type, context) {
    const builder = this.#builders.get(type);
    if (!builder) throw new Error(`Unsupported booking type: ${type}`);
    return builder(context);
  }
}
