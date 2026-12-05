import { NotFoundError } from '../errors/index.js';
import { ERROR_CODES } from '../constants.js';

export const notFound = (req, _res, next) =>
  next(new NotFoundError(ERROR_CODES.ROUTE_NOT_FOUND, `Route ${req.method} ${req.path} not found`));
