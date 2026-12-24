import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { PrismaClient } from '../generated/prisma/index.js';
import { PrismaPg } from '@prisma/adapter-pg';

// Input is an operator-reviewed JSON array of { "user_id": "123", "auth_id": "uuid" }.
// Run without --apply first. Never infer identities or roles from editable user metadata.
const file = process.argv[2];
if (!file || !process.env.DATABASE_URL || !process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error('Provide a mapping file and Supabase/database environment variables');
}
const mappings = JSON.parse(await readFile(file, 'utf8'));
if (!Array.isArray(mappings)) throw new Error('Expected an array');
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }, { schema: 'clinic' }),
});
const seenUsers = new Set();
const seenAuth = new Set();
try {
  const verified = [];
  for (const { user_id, auth_id } of mappings) {
    if (!/^\d+$/.test(String(user_id)) || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(auth_id) ||
        seenUsers.has(String(user_id)) || seenAuth.has(auth_id.toLowerCase())) throw new Error('Invalid or duplicate mapping');
    seenUsers.add(String(user_id)); seenAuth.add(auth_id.toLowerCase());
    const user = await prisma.user.findUnique({ where: { user_id: BigInt(user_id) } });
    const response = await fetch(`${process.env.SUPABASE_URL.replace(/\/$/, '')}/auth/v1/admin/users/${auth_id}`, {
      headers: { apikey: process.env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}` },
    });
    if (!response.ok) throw new Error('Supabase identity lookup failed');
    const identity = await response.json();
    if (!user || identity.id !== auth_id || !identity.email_confirmed_at ||
        identity.email?.toLowerCase() !== user.email.toLowerCase() ||
        (user.auth_id && user.auth_id !== auth_id)) throw new Error('Identity mapping mismatch');
    verified.push({ user_id: BigInt(user_id), auth_id });
  }
  if (process.argv.includes('--apply')) {
    await prisma.$transaction(verified.map(({ user_id, auth_id }) =>
      prisma.user.update({ where: { user_id }, data: { auth_id } })));
  }
  console.log(`${verified.length} mappings verified${process.argv.includes('--apply') ? ' and linked' : ' (dry run)'}`);
} finally {
  await prisma.$disconnect();
}
