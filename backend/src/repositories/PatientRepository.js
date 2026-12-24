import { BaseRepository } from './BaseRepository.js';

export class PatientRepository extends BaseRepository {
  /** Serialize booking checks for one patient inside the current transaction. */
  lockById(patientId) {
    return this.run((db) =>
      db.$queryRaw`SELECT patient_id FROM clinic.patients WHERE patient_id = ${patientId}::bigint FOR UPDATE`
    );
  }

  findByUserId(userId) {
    return this.run((db) => db.patient.findUnique({ where: { user_id: userId } }));
  }

  create(userId) {
    return this.run((db) => db.patient.create({ data: { user_id: userId } }));
  }

  /** Patients with any booking history with the given doctor (BR-10). */
  findLinkedToDoctor(doctorId) {
    return this.run((db) =>
      db.patient.findMany({
        where: {
          bookings: { some: { slot: { doctor_id: doctorId } } },
        },
        include: { user: { select: { full_name: true, email: true } } },
        orderBy: { user: { full_name: 'asc' } },
      })
    );
  }
}
