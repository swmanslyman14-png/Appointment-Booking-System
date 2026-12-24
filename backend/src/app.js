import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { createAuthenticate } from './middleware/authenticate.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';
import { createRateLimiter } from './middleware/rateLimiter.js';
import { createApiRouter } from './routes/index.js';

export function createApp({ container, env }) {
  const app = express();
  const limiterOptions = { windowMs: env.RATE_LIMIT_WINDOW_MS, max: env.RATE_LIMIT_MAX };
  const passThrough = (_req, _res, next) => next();
  const isTest = env.NODE_ENV === 'test';

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGIN.split(',').map((origin) => origin.trim()) }));
  app.use(express.json({ limit: '100kb' }));
  app.use('/api', isTest ? passThrough : createRateLimiter(limiterOptions));

  // Infrastructure probe for Docker/monitoring; not part of the business API.
  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

  app.use(
    '/api',
    createApiRouter({
      controllers: container.controllers,
      authenticate: createAuthenticate(container.auth, container.repos),
      // Credential endpoints get a stricter limit against brute-force attempts.
      authLimiter: isTest
        ? passThrough
        : createRateLimiter({ ...limiterOptions, max: Math.min(20, env.RATE_LIMIT_MAX) }),
    })
  );

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
