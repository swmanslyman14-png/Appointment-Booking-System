import { ERROR_CODES } from '../constants.js';

/** Base class for errors that are safe to show to the client. */
export class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = this.constructor.name;
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Invalid input', details) {
    super(400, ERROR_CODES.VALIDATION_ERROR, message, details);
  }
}

export class AuthError extends AppError {
  constructor(code = ERROR_CODES.UNAUTHORIZED, message = 'Authentication required') {
    super(401, code, message);
  }
}

export class ForbiddenError extends AppError {
  constructor(code = ERROR_CODES.FORBIDDEN, message = 'You are not allowed to do this') {
    super(403, code, message);
  }
}

export class NotFoundError extends AppError {
  constructor(code = ERROR_CODES.NOT_FOUND, message = 'Resource not found') {
    super(404, code, message);
  }
}

export class ConflictError extends AppError {
  constructor(code, message) {
    super(409, code, message);
  }
}

/** Raised by the repository layer so services never depend on Prisma error codes. */
export class UniqueViolationError extends Error {}
export class ExclusionViolationError extends Error {}

export const slotConflictFrom = (error) =>
  error instanceof UniqueViolationError
    ? new ConflictError(
        ERROR_CODES.SLOT_NOT_AVAILABLE,
        'This slot was just booked, please choose another'
      )
    : error;

export const overlapConflictFrom = (error) =>
  error instanceof ExclusionViolationError
    ? new ConflictError(ERROR_CODES.SLOT_OVERLAP, 'This time overlaps another slot for the doctor')
    : error;
