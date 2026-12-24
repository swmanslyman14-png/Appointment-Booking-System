import 'dotenv/config';
import { PrismaClient } from '../generated/prisma/index.js';
import { PrismaPg } from '@prisma/adapter-pg';
import { SupabaseAuth } from '../src/security/SupabaseAuth.js';

// Explicit operator action for a new administrator. Never promotes an existing account.
const { DATABASE_URL, SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY,
  BOOTSTRAP_ADMIN_EMAIL, BOOTSTRAP_ADMIN_PASSWORD, BOOTSTRAP_ADMIN_NAME } = process.env;
if (!DATABASE_URL || !SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY ||
    !BOOTSTRAP_ADMIN_EMAIL || !BOOTSTRAP_ADMIN_PASSWORD || BOOTSTRAP_ADMIN_PASSWORD.length < 12 ||
    !BOOTSTRAP_ADMIN_NAME || BOOTSTRAP_ADMIN_NAME.length > 120) {
  throw new Error('Set database, Supabase and bootstrap administrator environment variables');
}
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: DATABASE_URL }, { schema: 'clinic' }),
});
try {
  const email = BOOTSTRAP_ADMIN_EMAIL.trim().toLowerCase();
  if (await prisma.user.findUnique({ where: { email } })) throw new Error('Account already exists; use identity linking for existing users');
  const auth = new SupabaseAuth(process.env);
  const identity = await auth.createConfirmedUser(email, BOOTSTRAP_ADMIN_PASSWORD);
  try {
    await prisma.user.create({ data: {
      auth_id: identity.id, email, full_name: BOOTSTRAP_ADMIN_NAME, role: 'Administrator',
    } });
  } catch (error) {
    try {
      await auth.deleteUser(identity.id);
    } catch (cleanupError) {
      console.error(`Failed to clean up Supabase Auth user ${identity.id}:`, cleanupError?.message);
    }
    throw error;
  }
  console.log('Administrator created');
} finally {
  await prisma.$disconnect();
}
