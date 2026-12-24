import { ERROR_CODES, ROLES } from '../constants.js';
import { presentDoctor } from '../presenters.js';
import { logger } from '../utils/logger.js';
import {
  ConflictError,
  NotFoundError,
  UniqueViolationError,
  ValidationError,
} from '../errors/index.js';

const emailTaken = () =>
  new ConflictError(ERROR_CODES.EMAIL_EXISTS, 'This email is already registered');

export class AdminDoctorService {
  constructor({ repos, transactions, auth, clock }) {
    this.repos = repos;
    this.transactions = transactions;
    this.auth = auth;
    this.clock = clock;
  }

  /** FR-10: creates the doctor's login account and profile together. */
  async addDoctor({ full_name, email, password, specialty_id }) {
    const specialty = await this.repos.specialties.findById(specialty_id);
    if (!specialty) {
      throw new ValidationError('Specialty does not exist', [
        { field: 'specialty_id', message: 'unknown specialty' },
      ]);
    }
    if (await this.repos.users.findByEmail(email)) throw emailTaken();
    const identity = await this.auth.createConfirmedUser(email, password);
    try {
      const doctor = await this.transactions.run(async (repos) => {
        if (await repos.users.findByEmail(email)) throw emailTaken();
        const user = await repos.users.create({
          full_name,
          email,
          auth_id: identity.id,
          role: ROLES.DOCTOR,
        });
        return repos.doctors.create({ user_id: user.user_id, specialty_id });
      });
      return { doctor_id: doctor.doctor_id, message: 'Doctor added' };
    } catch (error) {
      try {
        await this.auth.deleteUser(identity.id);
      } catch (cleanupError) {
        logger.error('Failed to clean up orphaned Supabase Auth user', {
          auth_id: identity.id,
          message: cleanupError?.message,
        });
      }
      throw error instanceof UniqueViolationError ? emailTaken() : error;
    }
  }

  /** Update of the doctor profile: name (login account) and/or specialty. */
  updateDoctor(doctorId, { full_name, specialty_id }) {
    return this.transactions.run(async (repos) => {
      const doctor = await repos.doctors.findById(doctorId);
      if (!doctor) throw new NotFoundError(ERROR_CODES.DOCTOR_NOT_FOUND, 'Doctor not found');
      if (specialty_id !== undefined) {
        if (!(await repos.specialties.findById(specialty_id))) {
          throw new ValidationError('Specialty does not exist', [
            { field: 'specialty_id', message: 'unknown specialty' },
          ]);
        }
        await repos.doctors.updateSpecialty(doctorId, specialty_id);
      }
      if (full_name !== undefined) await repos.users.updateFullName(doctor.user_id, full_name);
      return presentDoctor(await repos.doctors.findById(doctorId));
    });
  }

  /** FR-11 / BR-08: soft removal; history is preserved. */
  removeDoctor(doctorId) {
    return this.transactions.run(async (repos) => {
      const doctor = await repos.doctors.findById(doctorId);
      if (!doctor) throw new NotFoundError(ERROR_CODES.DOCTOR_NOT_FOUND, 'Doctor not found');
      const upcoming = await repos.bookings.countFutureActiveForDoctor(doctorId, this.clock.now());
      if (upcoming > 0) {
        throw new ConflictError(
          ERROR_CODES.DOCTOR_HAS_BOOKINGS,
          'This doctor still has active or future bookings'
        );
      }
      await repos.doctors.setBookable(doctorId, false);
      return { doctor_id: doctorId, is_bookable: false, message: 'Doctor removed from booking' };
    });
  }
}
