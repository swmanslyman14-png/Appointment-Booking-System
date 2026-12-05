import rateLimit from 'express-rate-limit';
import { ERROR_CODES } from '../constants.js';

export const createRateLimiter = ({ windowMs, max }) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) =>
      res
        .status(429)
        .json({ error: ERROR_CODES.RATE_LIMITED, message: 'Too many requests, try again later' }),
  });
