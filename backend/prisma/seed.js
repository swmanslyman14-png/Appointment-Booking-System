import 'dotenv/config';
import { PrismaClient } from '../generated/prisma/index.js';
import { PrismaPg } from '@prisma/adapter-pg';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }, { schema: 'clinic' }),
});
try {
  for (const specialty_name of ['Cardiology', 'Dermatology', 'Pediatrics', 'Orthopedics', 'General Medicine']) {
    await prisma.specialty.upsert({ where: { specialty_name }, update: {}, create: { specialty_name } });
  }
} finally {
  await prisma.$disconnect();
}
