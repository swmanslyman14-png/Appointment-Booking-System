/**
 * Idempotent seed: safe to run on every container start (`npx prisma db seed`).
 * Creates the specialties, one administrator, three doctors, one patient and a few
 * future slots per doctor. Existing rows are never overwritten.
 *
 * Demo credentials (change them outside local development):
 *   admin@clinic.test    / Admin12345   (Administrator)
 *   dr.sara@clinic.test  / Doctor12345  (Doctor, Cardiology)
 *   patient@clinic.test  / Patient12345 (Patient)
 */
import 'dotenv/config';
import bcrypt from 'bcrypt';
import { PrismaClient } from '../generated/prisma/index.js';
import { PrismaPg } from '@prisma/adapter-pg';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });
const ROUNDS = Number(process.env.BCRYPT_ROUNDS ?? 10);

const SPECIALTIES = ['Cardiology', 'Dermatology', 'Pediatrics', 'Orthopedics', 'General Medicine'];

const DOCTORS = [
  { full_name: 'Dr. Sara Haddad', email: 'dr.sara@clinic.test', specialty: 'Cardiology' },
  { full_name: 'Dr. Omar Khalil', email: 'dr.omar@clinic.test', specialty: 'Dermatology' },
  { full_name: 'Dr. Lina Nasser', email: 'dr.lina@clinic.test', specialty: 'Pediatrics' },
];

const upsertUser = async ({ full_name, email, password, role }) => {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return existing;
  const password_hash = await bcrypt.hash(password, ROUNDS);
  return prisma.user.create({ data: { full_name, email, password_hash, role } });
};

/** Three 30-minute slots on each of the next 3 days (09:00, 09:30, 10:00 UTC). */
const buildSlots = (doctor_id) => {
  const slots = [];
  for (let day = 1; day <= 3; day += 1) {
    for (const [hour, minute] of [[9, 0], [9, 30], [10, 0]]) {
      const start = new Date();
      start.setUTCDate(start.getUTCDate() + day);
      start.setUTCHours(hour, minute, 0, 0);
      slots.push({ doctor_id, start_time: start, end_time: new Date(start.getTime() + 30 * 60_000) });
    }
  }
  return slots;
};

async function main() {
  for (const specialty_name of SPECIALTIES) {
    await prisma.specialty.upsert({
      where: { specialty_name },
      update: {},
      create: { specialty_name },
    });
  }

  await upsertUser({
    full_name: 'System Administrator',
    email: 'admin@clinic.test',
    password: 'Admin12345',
    role: 'Administrator',
  });

  for (const entry of DOCTORS) {
    const user = await upsertUser({ ...entry, password: 'Doctor12345', role: 'Doctor' });
    const specialty = await prisma.specialty.findUnique({
      where: { specialty_name: entry.specialty },
    });
    const doctor =
      (await prisma.doctor.findUnique({ where: { user_id: user.user_id } })) ??
      (await prisma.doctor.create({
        data: { user_id: user.user_id, specialty_id: specialty.specialty_id },
      }));
    // Only seed slots for a doctor that has none, so re-running never duplicates or overlaps.
    if ((await prisma.appointmentSlot.count({ where: { doctor_id: doctor.doctor_id } })) === 0) {
      await prisma.appointmentSlot.createMany({ data: buildSlots(doctor.doctor_id) });
    }
  }

  const patientUser = await upsertUser({
    full_name: 'Demo Patient',
    email: 'patient@clinic.test',
    password: 'Patient12345',
    role: 'Patient',
  });
  if (!(await prisma.patient.findUnique({ where: { user_id: patientUser.user_id } }))) {
    await prisma.patient.create({ data: { user_id: patientUser.user_id } });
  }

  console.log('Seed completed');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
