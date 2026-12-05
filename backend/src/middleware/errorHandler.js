import { AppError } from '../errors/index.js';
import { ERROR_CODES } from '../constants.js';
import { logger } from '../utils/logger.js';

// Express identifies error middleware by its 4-argument signature.
// eslint-disable-next-line no-unused-vars
export function errorHandler(error, _req, res, _next) {
  if (error instanceof AppError) {
    const body = { error: error.code, message: error.message };
    if (error.details) body.details = error.details;
    return res.status(error.status).json(body);
  }
  if (error?.type === 'entity.parse.failed') {
    return res
      .status(400)
      .json({ error: ERROR_CODES.VALIDATION_ERROR, message: 'Request body is not valid JSON' });
  }
  logger.error('Unhandled error', { message: error?.message, stack: error?.stack });
  return res
    .status(500)
    .json({ error: ERROR_CODES.INTERNAL_ERROR, message: 'Something went wrong. Please try again.' });
}
