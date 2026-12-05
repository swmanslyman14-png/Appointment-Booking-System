import { Prisma } from '../../generated/prisma/index.js';
import { ExclusionViolationError, UniqueViolationError } from '../errors/index.js';

/** Converts driver-specific failures into domain-level errors; unknown errors pass through. */
export function translateDbError(error) {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    return new UniqueViolationError(error.message);
  }
  const message = String(error?.message ?? '').toLowerCase();
  if (message.includes('23p01') || message.includes('exclusion constraint')) {
    return new ExclusionViolationError(error.message);
  }
  return error;
}
