import { AuthError } from '../errors/index.js';
import { ERROR_CODES } from '../constants.js';

export const createAuthenticate = (tokenService) => (req, _res, next) => {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) {
    return next(new AuthError(ERROR_CODES.UNAUTHORIZED, 'Authentication required'));
  }
  try {
    const payload = tokenService.verify(token);
    req.user = {
      userId: payload.userId,
      role: payload.role,
      patientId: payload.patientId ?? null,
      doctorId: payload.doctorId ?? null,
    };
    return next();
  } catch (error) {
    return next(error);
  }
};
