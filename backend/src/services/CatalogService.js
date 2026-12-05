import { ERROR_CODES } from '../constants.js';
import { NotFoundError } from '../errors/index.js';
import { presentDoctor, presentSlot } from '../presenters.js';

export class CatalogService {
  constructor({ repos, clock }) {
    this.repos = repos;
    this.clock = clock;
  }

  async listSpecialties() {
    return { specialties: await this.repos.specialties.findAll() };
  }

  async listDoctors({ specialty_id }) {
    const doctors = await this.repos.doctors.findBookable(specialty_id);
    return { doctors: doctors.map(presentDoctor) };
  }

  async listAvailableSlots(doctorId) {
    const doctor = await this.repos.doctors.findById(doctorId);
    if (!doctor || !doctor.is_bookable) {
      throw new NotFoundError(ERROR_CODES.DOCTOR_NOT_FOUND, 'Doctor not found');
    }
    const slots = await this.repos.slots.findAvailableByDoctor(doctorId, this.clock.now());
    return { doctor_id: doctorId, slots: slots.map(presentSlot) };
  }
}
