import { BOOKING_STATUS } from '../constants.js';
import { BaseRepository } from './BaseRepository.js';

const WITH_SLOT_AND_DOCTOR = {
  slot: {
    include: { doctor: { include: { user: { select: { full_name: true } }, specialty: true } } },
  },
};
const PATIENT_NAME = { patient: { include: { user: { select: { full_name: true, email: true } } } } };

export class BookingRepository extends BaseRepository {
  create(data) {
    return this.run((db) => db.booking.create({ data }));
  }

  findById(bookingId) {
    return this.run((db) =>
      db.booking.findUnique({ where: { booking_id: bookingId }, include: { slot: true } })
    );
  }

  findByPatient(patientId) {
    return this.run((db) =>
      db.booking.findMany({
        where: { patient_id: patientId },
        include: WITH_SLOT_AND_DOCTOR,
        orderBy: { slot: { start_time: 'desc' } },
      })
    );
  }

  /** Find an active appointment for this patient with any temporal overlap. */
  findActiveOverlapForPatient(patientId, startTime, endTime) {
    return this.run((db) =>
      db.booking.findFirst({
        where: {
          patient_id: patientId,
          status: BOOKING_STATUS.ACTIVE,
          slot: {
            start_time: { lt: endTime },
            end_time: { gt: startTime },
          },
        },
        select: { booking_id: true },
      })
    );
  }

  findAll() {
    return this.run((db) =>
      db.booking.findMany({
        include: { ...WITH_SLOT_AND_DOCTOR, ...PATIENT_NAME },
        orderBy: { booking_date: 'desc' },
      })
    );
  }

  findByDoctor(doctorId) {
    return this.run((db) =>
      db.booking.findMany({
        where: { slot: { doctor_id: doctorId } },
        include: { slot: true, ...PATIENT_NAME },
        orderBy: { slot: { start_time: 'asc' } },
      })
    );
  }

  updateStatus(bookingId, status) {
    return this.run((db) =>
      db.booking.update({ where: { booking_id: bookingId }, data: { status } })
    );
  }

  countFutureActiveForDoctor(doctorId, after) {
    return this.run((db) =>
      db.booking.count({
        where: {
          status: BOOKING_STATUS.ACTIVE,
          slot: { doctor_id: doctorId, start_time: { gt: after } },
        },
      })
    );
  }

  async hasRelation(patientId, doctorId) {
    const total = await this.run((db) =>
      db.booking.count({
        where: {
          patient_id: patientId,
          slot: { doctor_id: doctorId },
        },
      })
    );
    return total > 0;
  }
}
