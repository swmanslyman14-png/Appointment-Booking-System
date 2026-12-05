import { ForbiddenError } from '../errors/index.js';

export const requireRole =
  (...allowedRoles) =>
  (req, _res, next) =>
    allowedRoles.includes(req.user?.role)
      ? next()
      : next(new ForbiddenError(undefined, 'You do not have access to this resource'));
