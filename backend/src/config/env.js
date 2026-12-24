import 'dotenv/config';
import { z } from 'zod';
import { logger } from '../utils/logger.js';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  SUPABASE_URL: z.url().refine((v) => new URL(v).protocol === 'https:', 'HTTPS required'),
  PASSWORD_REDIRECT_URL: z.url(),
  SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  const problems = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
  throw new Error(`Invalid environment configuration: ${problems}`);
}

if (parsed.data.SUPABASE_SERVICE_ROLE_KEY === parsed.data.SUPABASE_ANON_KEY) {
  logger.warn(
    'SUPABASE_SERVICE_ROLE_KEY equals SUPABASE_ANON_KEY. Adding doctors will fail until the service_role/secret key is set.'
  );
}

export const env = Object.freeze(parsed.data);
