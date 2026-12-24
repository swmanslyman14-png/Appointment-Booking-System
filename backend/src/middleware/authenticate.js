import { AuthError } from '../errors/index.js';
import { ERROR_CODES, ROLES } from '../constants.js';

export const createAuthenticate = (auth, repos) => async (req, _res, next) => {
  try {
    const [scheme, token, extra] = (req.headers.authorization ?? '').split(' ');
    if (scheme?.toLowerCase() !== 'bearer' || !token || extra) throw new AuthError();
    const identity = await auth.verify(token);
    const user = await repos.users.findByAuthId(identity.id);
    if (!user?.is_active) throw new AuthError(ERROR_CODES.UNAUTHORIZED, 'Session is invalid');
    const patient = user.role === ROLES.PATIENT ? await repos.patients.findByUserId(user.user_id) : null;
    const doctor = user.role === ROLES.DOCTOR ? await repos.doctors.findByUserId(user.user_id) : null;
    req.user = { userId: user.user_id, role: user.role, patientId: patient?.patient_id ?? null, doctorId: doctor?.doctor_id ?? null };
    req.accessToken = token;
    next();
  } catch (error) {
    next(error);
  }
};
