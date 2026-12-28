import { AppError, AuthError, ConflictError, ValidationError } from '../errors/index.js';
import { ERROR_CODES } from '../constants.js';

// Supabase validates access tokens remotely, including signing-key rotation.
export class SupabaseAuth {
  constructor({ SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY }) {
    this.url = SUPABASE_URL.replace(/\/$/, '');
    this.key = SUPABASE_ANON_KEY;
    this.adminKey = SUPABASE_SERVICE_ROLE_KEY;
  }

  async request(path, { body, token, admin = false, method = 'POST', errorCode = ERROR_CODES.INVALID_LOGIN } = {}) {
    const key = admin ? this.adminKey : this.key;
    if (!key) throw new Error('Supabase configuration is missing');
    const response = await fetch(`${this.url}/auth/v1/${path}`, {
      method,
      headers: { apikey: key, Authorization: `Bearer ${token || key}`, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status >= 500) throw new Error('Authentication provider unavailable');
      // A rejected admin call is a server configuration fault, not a bad email or password.
      if (admin && (response.status === 401 || response.status === 403)) {
        throw new Error('Supabase rejected SUPABASE_SERVICE_ROLE_KEY (use the service_role/secret key)');
      }
      if (data.error_code === 'weak_password') {
        throw new ValidationError('Password is too weak', [
          { field: 'password', message: 'password is too weak, choose a stronger one' },
        ]);
      }
      if (response.status === 429) {
        throw new AppError(429, ERROR_CODES.RATE_LIMITED, 'Too many attempts, please try again later');
      }
      if (data.error_code === 'email_not_confirmed') {
        throw new AuthError(ERROR_CODES.EMAIL_NOT_CONFIRMED, 'Please confirm your email before signing in');
      }
      if (data.error_code === 'email_address_invalid') {
        throw new AppError(400, ERROR_CODES.EMAIL_INVALID, 'This email address is not accepted');
      }
      if (data.code === 'email_exists' || data.error_code === 'email_exists' || data.error_code === 'user_already_exists') {
        throw new ConflictError(ERROR_CODES.EMAIL_EXISTS, 'This email is already registered');
      }
      throw new AuthError(errorCode, 'Authentication request was rejected');
    }
    return data;
  }

  signup(email, password, full_name) {
    return this.request('signup', { body: { email, password, data: { full_name } } });
  }

  login(email, password) {
    return this.request('token?grant_type=password', { body: { email, password } });
  }

  refresh(refresh_token) {
    return this.request('token?grant_type=refresh_token', {
      body: { refresh_token },
      errorCode: ERROR_CODES.UNAUTHORIZED,
    });
  }

  async verify(token) {
    const identity = await this.request('user', {
      token,
      method: 'GET',
      errorCode: ERROR_CODES.UNAUTHORIZED,
    });
    if (typeof identity?.id !== 'string' || !identity.id) {
      throw new AuthError(ERROR_CODES.UNAUTHORIZED, 'Invalid session identity');
    }
    return identity;
  }

  logout(token) {
    return this.request('logout?scope=local', { token, errorCode: ERROR_CODES.UNAUTHORIZED });
  }

  recover(email, redirectTo) {
    return this.request(`recover?redirect_to=${encodeURIComponent(redirectTo)}`, { body: { email } });
  }

  updatePassword(token, password) {
    return this.request('user', {
      token,
      method: 'PUT',
      body: { password },
      errorCode: ERROR_CODES.UNAUTHORIZED,
    });
  }

  createConfirmedUser(email, password) {
    return this.request('admin/users', { admin: true, body: { email, password, email_confirm: true } });
  }

  deleteUser(authId) {
    return this.request(`admin/users/${encodeURIComponent(authId)}`, {
      admin: true,
      method: 'DELETE',
      errorCode: ERROR_CODES.INTERNAL_ERROR,
    });
  }
}
