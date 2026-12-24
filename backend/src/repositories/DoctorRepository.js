import { BaseRepository } from './BaseRepository.js';

const WITH_PROFILE = { user: { select: { full_name: true, email: true } }, specialty: true };

export class DoctorRepository extends BaseRepository {
  findBookable(specialtyId) {
    return this.run((db) =>
      db.doctor.findMany({
        where: { is_bookable: true, ...(specialtyId ? { specialty_id: specialtyId } : {}) },
        include: WITH_PROFILE,
        orderBy: { user: { full_name: 'asc' } },
      })
    );
  }

  findById(doctorId) {
    return this.run((db) =>
      db.doctor.findUnique({ where: { doctor_id: doctorId }, include: WITH_PROFILE })
    );
  }

  findByUserId(userId) {
    return this.run((db) => db.doctor.findUnique({ where: { user_id: userId } }));
  }

  /**
   * Row-level lock on the doctor for the rest of the transaction. Slot writers take it
   * first so two admins editing the same doctor's schedule run one after another:
   * without it, two concurrent overlapping inserts can deadlock inside PostgreSQL's
   * exclusion-constraint check (SQLSTATE 40P01) instead of failing cleanly with 23P01.
   * NO KEY UPDATE still allows the foreign-key checks of unrelated inserts.
   */
  lockById(doctorId) {
    return this.run((db) =>
      db.$queryRaw`SELECT doctor_id FROM clinic.doctors WHERE doctor_id = ${doctorId}::bigint FOR NO KEY UPDATE`
    );
  }

  create({ user_id, specialty_id }) {
    return this.run((db) => db.doctor.create({ data: { user_id, specialty_id } }));
  }

  updateSpecialty(doctorId, specialtyId) {
    return this.run((db) =>
      db.doctor.update({ where: { doctor_id: doctorId }, data: { specialty_id: specialtyId } })
    );
  }

  setBookable(doctorId, isBookable) {
    return this.run((db) =>
      db.doctor.update({ where: { doctor_id: doctorId }, data: { is_bookable: isBookable } })
    );
  }
}
