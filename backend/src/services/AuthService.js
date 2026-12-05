import { ERROR_CODES, ROLES } from '../constants.js';
import { AuthError, ConflictError, UniqueViolationError } from '../errors/index.js';

const emailTaken = () =>
  new ConflictError(ERROR_CODES.EMAIL_EXISTS, 'This email is already registered');

export class AuthService {
  constructor({ repos, transactions, passwords, tokens }) {
    this.repos = repos;
    this.transactions = transactions;
    this.passwords = passwords;
    this.tokens = tokens;
  }

  async register({ full_name, email, password }) {
    const password_hash = await this.passwords.hash(password);
    try {
      const patient = await this.transactions.run(async (repos) => {
        if (await repos.users.findByEmail(email)) throw emailTaken();
        const user = await repos.users.create({
          full_name,
          email,
          password_hash,
          role: ROLES.PATIENT,
        });
        return repos.patients.create(user.user_id);
      });
      return { patient_id: patient.patient_id, message: 'Account created' };
    } catch (error) {
      throw error instanceof UniqueViolationError ? emailTaken() : error;
    }
  }

  async login({ email, password }) {
    const user = await this.repos.users.findByEmail(email);
    const passwordMatches = await this.passwords.compare(password, user?.password_hash ?? null);
    if (!user || !passwordMatches || !user.is_active) {
      throw new AuthError(ERROR_CODES.INVALID_LOGIN, 'Email or password is incorrect');
    }
    const profile = await this.#profileClaims(user);
    const token = this.tokens.sign({ userId: user.user_id, role: user.role, ...profile });
    return { token, role: user.role, name: user.full_name };
  }

  async getProfile(authenticatedUser) {
    const user = await this.repos.users.findProfileById(authenticatedUser.userId);
    if (!user) throw new AuthError(ERROR_CODES.UNAUTHORIZED, 'Session is invalid or has expired');
    return {
      full_name: user.full_name,
      email: user.email,
      role: user.role,
      specialty_name: user.doctor?.specialty?.specialty_name ?? null,
      is_bookable: user.doctor?.is_bookable ?? null,
    };
  }

  async #profileClaims(user) {
    if (user.role === ROLES.PATIENT) {
      const patient = await this.repos.patients.findByUserId(user.user_id);
      return { patientId: patient?.patient_id ?? null };
    }
    if (user.role === ROLES.DOCTOR) {
      const doctor = await this.repos.doctors.findByUserId(user.user_id);
      return { doctorId: doctor?.doctor_id ?? null };
    }
    return {};
  }
}
