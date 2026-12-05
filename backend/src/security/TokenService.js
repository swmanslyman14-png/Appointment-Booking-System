import jwt from 'jsonwebtoken';
import { AuthError } from '../errors/index.js';
import { ERROR_CODES } from '../constants.js';

const ALGORITHM = 'HS256';

export class TokenService {
  constructor({ secret, expiresIn }) {
    this.secret = secret;
    this.expiresIn = expiresIn;
  }

  sign(payload) {
    return jwt.sign(payload, this.secret, { algorithm: ALGORITHM, expiresIn: this.expiresIn });
  }

  verify(token) {
    try {
      return jwt.verify(token, this.secret, { algorithms: [ALGORITHM] });
    } catch {
      throw new AuthError(ERROR_CODES.UNAUTHORIZED, 'Session is invalid or has expired');
    }
  }
}
