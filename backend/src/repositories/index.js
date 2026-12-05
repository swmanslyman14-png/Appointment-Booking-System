import { BookingRepository } from './BookingRepository.js';
import { DoctorRepository } from './DoctorRepository.js';
import { PatientRepository } from './PatientRepository.js';
import { SlotRepository } from './SlotRepository.js';
import { SpecialtyRepository } from './SpecialtyRepository.js';
import { UserRepository } from './UserRepository.js';

/** Builds the full repository set bound to one database client (plain or transactional). */
export const createRepositories = (db) => ({
  users: new UserRepository(db),
  patients: new PatientRepository(db),
  doctors: new DoctorRepository(db),
  specialties: new SpecialtyRepository(db),
  slots: new SlotRepository(db),
  bookings: new BookingRepository(db),
});
