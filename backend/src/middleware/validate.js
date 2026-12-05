import { ValidationError } from '../errors/index.js';

/** Validates req[source] with a zod schema and exposes the parsed value as req.valid[source]. */
export const validate =
  (schema, source = 'body') =>
  (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || source,
        message: issue.message,
      }));
      return next(new ValidationError('Please correct the invalid fields', details));
    }
    req.valid = { ...req.valid, [source]: result.data };
    return next();
  };
