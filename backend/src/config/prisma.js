import { readFileSync } from 'node:fs';
import { PrismaClient } from '../../generated/prisma/index.js';
import { PrismaPg } from '@prisma/adapter-pg';
import { env } from './env.js';

const supabaseCa = readFileSync(new URL('../../certs/prod-ca-2021.crt', import.meta.url), 'utf8');

/**
 * Singleton pattern: ES modules are evaluated once, so every importer shares this
 * single PrismaClient (and therefore a single connection pool).
 */
const adapter = new PrismaPg(
  {
    connectionString: env.DATABASE_URL,
    // The throwaway PostgreSQL used by tests (locally and in CI) has no TLS.
    ssl: env.NODE_ENV === 'test' ? false : { ca: supabaseCa, rejectUnauthorized: true },
    max: 5,
    connectionTimeoutMillis: 10000,
  },
  { schema: 'clinic' }
);

export const prisma = new PrismaClient({
  adapter,
  log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
});
