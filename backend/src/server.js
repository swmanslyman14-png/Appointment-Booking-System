import { createApp } from './app.js';
import { systemClock } from './config/clock.js';
import { env } from './config/env.js';
import { prisma } from './config/prisma.js';
import { buildContainer } from './container.js';
import { logger } from './utils/logger.js';

const container = buildContainer({ prisma, env, clock: systemClock });
const app = createApp({ container, env });

const server = app.listen(env.PORT, () => {
  logger.info('API listening', { port: env.PORT, environment: env.NODE_ENV });
});

const shutdown = (signal) => {
  logger.info('Shutting down', { signal });
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
