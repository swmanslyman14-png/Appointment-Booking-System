import { BOOKING_TYPE, ERROR_CODES } from '../constants.js';
import { ForbiddenError } from '../errors/index.js';
import { presentScheduleBooking, presentSlot } from '../presenters.js';

export class DoctorPortalService {
  constructor({ repos, bookingService }) {
    this.repos = repos;
    this.bookingService = bookingService;
  }

  /** FR-17: read-only; the doctor id always comes from the verified token. */
  async getSchedule(user) {
    const doctorId = this.#requireDoctorId(user);
    const [slots, bookings] = await Promise.all([
      this.repos.slots.findScheduleByDoctor(doctorId),
      this.repos.bookings.findByDoctor(doctorId),
    ]);
    return {
      doctor_id: doctorId,
      slots: slots.map((slot) => {
        const [active] = slot.bookings;
        return {
          ...presentSlot(slot),
          status: slot.status,
          booking: active
            ? {
                booking_id: active.booking_id,
                booking_type: active.booking_type,
                patient: { patient_id: active.patient_id, full_name: active.patient.user.full_name },
              }
            : null,
        };
      }),
      bookings: bookings.map(presentScheduleBooking),
    };
  }

  async listPatients(user) {
    const doctorId = this.#requireDoctorId(user);
    const patients = await this.repos.patients.findLinkedToDoctor(doctorId);
    return {
      patients: patients.map((p) => ({
        patient_id: p.patient_id,
        full_name: p.user.full_name,
        email: p.user.email,
      })),
    };
  }

  /** FR-18 / BR-10 */
  bookFollowUp(user, { patient_id, slot_id }) {
    const doctorId = this.#requireDoctorId(user);
    return this.bookingService.createBooking({
      type: BOOKING_TYPE.FOLLOW_UP,
      patientId: patient_id,
      slotId: slot_id,
      creatorUserId: user.userId,
      extraChecks: async (slot, repos) => {
        if (!(await repos.bookings.hasRelation(patient_id, doctorId))) {
          throw new ForbiddenError(
            ERROR_CODES.NO_BOOKING_RELATION,
            'This patient has no booking with you'
          );
        }
        if (slot.doctor_id !== doctorId) {
          throw new ForbiddenError(ERROR_CODES.SLOT_NOT_OWNED, 'This slot does not belong to you');
        }
      },
    });
  }

  #requireDoctorId(user) {
    if (!user.doctorId) {
      throw new ForbiddenError(ERROR_CODES.FORBIDDEN, 'No doctor profile is linked to this account');
    }
    return user.doctorId;
  }
}
