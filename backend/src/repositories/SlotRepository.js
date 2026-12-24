import { BOOKING_STATUS, SLOT_STATUS } from '../constants.js';
import { BaseRepository } from './BaseRepository.js';

export class SlotRepository extends BaseRepository {
  /** Slot with its doctor and complete booking history. */
  findById(slotId) {
    return this.run((db) =>
      db.appointmentSlot.findUnique({
        where: { slot_id: slotId },
        include: { doctor: true, bookings: true },
      })
    );
  }

  /** Future, enabled slots without an active booking (FR-06). */
  findAvailableByDoctor(doctorId, after) {
    return this.run((db) =>
      db.appointmentSlot.findMany({
        where: {
          doctor_id: doctorId,
          status: SLOT_STATUS.AVAILABLE,
          start_time: { gt: after },
          bookings: { none: { status: BOOKING_STATUS.ACTIVE } },
        },
        orderBy: { start_time: 'asc' },
      })
    );
  }

  findOverlapping({ doctorId, startTime, endTime, excludeSlotId }) {
    return this.run((db) =>
      db.appointmentSlot.findMany({
        where: {
          doctor_id: doctorId,
          status: SLOT_STATUS.AVAILABLE,
          start_time: { lt: endTime },
          end_time: { gt: startTime },
          ...(excludeSlotId ? { slot_id: { not: excludeSlotId } } : {}),
        },
      })
    );
  }

  /** Enabled slots of one doctor with their active booking and patient name. */
  findScheduleByDoctor(doctorId) {
    return this.run((db) =>
      db.appointmentSlot.findMany({
        where: { doctor_id: doctorId, status: SLOT_STATUS.AVAILABLE },
        include: {
          bookings: {
            where: { status: BOOKING_STATUS.ACTIVE },
            include: { patient: { include: { user: { select: { full_name: true } } } } },
          },
        },
        orderBy: { start_time: 'asc' },
      })
    );
  }

  create({ doctor_id, start_time, end_time }) {
    return this.run((db) => db.appointmentSlot.create({ data: { doctor_id, start_time, end_time } }));
  }

  createManyAndReturn(rows) {
    return this.run((db) => db.appointmentSlot.createManyAndReturn({ data: rows }));
  }

  update(slotId, data) {
    return this.run((db) => db.appointmentSlot.update({ where: { slot_id: slotId }, data }));
  }

  delete(slotId) {
    return this.run((db) => db.appointmentSlot.delete({ where: { slot_id: slotId } }));
  }
}
