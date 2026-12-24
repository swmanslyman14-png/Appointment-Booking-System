import { ERROR_CODES, ROLES } from '../constants.js';
import { AuthError, ConflictError, UniqueViolationError } from '../errors/index.js';

export class AuthService {
  constructor({ repos, transactions, auth }) {
    Object.assign(this, { repos, transactions, auth });
  }

  async register({ full_name, email, password }) {
    await this.auth.signup(email, password, full_name);
    return { message: 'Check your email to confirm your account' };
  }

  async login({ email, password }) {
    const session = await this.auth.login(email, password);
    const identity = session.user?.id ? session.user : await this.auth.verify(session.access_token);
    if (!identity?.id) throw new AuthError(ERROR_CODES.UNAUTHORIZED, 'Invalid session identity');
    let user = await this.repos.users.findByAuthId(identity.id);
    if (!user) {
      // Only new patient accounts are provisioned here. Never link existing rows by email.
      const name = identity.user_metadata?.full_name;
      if (typeof name !== 'string' || name.trim().length < 2 || name.length > 120 || !identity.email_confirmed_at) {
        throw new AuthError(ERROR_CODES.UNAUTHORIZED, 'Account requires verification or migration');
      }
      try {
        user = await this.transactions.run(async (repos) => {
          const created = await repos.users.create({ full_name: name.trim(), email: identity.email.toLowerCase(), auth_id: identity.id, role: ROLES.PATIENT });
          await repos.patients.create(created.user_id);
          return created;
        });
      } catch (error) {
        if (!(error instanceof UniqueViolationError)) throw error;
        user = await this.repos.users.findByAuthId(identity.id);
        if (!user) throw new ConflictError(ERROR_CODES.EMAIL_EXISTS, 'Account requires migration');
      }
    }
    if (!user.is_active) throw new AuthError(ERROR_CODES.INVALID_LOGIN, 'Account is inactive');
    return { token: session.access_token, refreshToken: session.refresh_token, role: user.role, name: user.full_name };
  }

  async getProfile(authenticatedUser) {
    const user = await this.repos.users.findProfileById(authenticatedUser.userId);
    if (!user) throw new AuthError();
    return {
      full_name: user.full_name, email: user.email, role: user.role,
      specialty_name: user.doctor?.specialty?.specialty_name ?? null,
      is_bookable: user.doctor?.is_bookable ?? null,
    };
  }

  async refresh(refreshToken) {
    const session = await this.auth.refresh(refreshToken);
    const identity = session.user?.id ? session.user : await this.auth.verify(session.access_token);
    if (!identity?.id) throw new AuthError(ERROR_CODES.UNAUTHORIZED, 'Invalid session identity');
    const user = await this.repos.users.findByAuthId(identity.id);
    if (!user?.is_active) throw new AuthError();
    return { token: session.access_token, refreshToken: session.refresh_token, role: user.role, name: user.full_name };
  }
}
