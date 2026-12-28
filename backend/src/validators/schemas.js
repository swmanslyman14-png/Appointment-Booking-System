import { z } from 'zod';

const id = z.coerce.number().int().positive();
const optionalId = z.preprocess((v) => (v === '' ? undefined : v), id.optional());
const fullName = z.string().trim().min(2, 'must be at least 2 characters').max(120);
const email = z.string().trim().toLowerCase().email('must be a valid email').max(255);
const password = z
  .string()
  .min(8, 'must be at least 8 characters')
  .regex(/\p{L}/u, 'must contain a letter')
  .regex(/\p{N}/u, 'must contain a digit')
  .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'must be at most 72 bytes');
const isoDate = z
  .string()
  .datetime({ offset: true, message: 'must be an ISO 8601 date-time' })
  .transform((value) => new Date(value));
const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'must be YYYY-MM-DD')
  .refine((value) => {
    const [y, m, d] = value.split('-').map(Number);
    const parsed = new Date(Date.UTC(y, m - 1, d));
    return parsed.getUTCFullYear() === y && parsed.getUTCMonth() === m - 1 && parsed.getUTCDate() === d;
  }, 'must be a valid calendar date');
const timeOfDay = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'must be HH:mm (24-hour)');
const toMinutes = (value) => {
  const [h, m] = value.split(':').map(Number);
  return h * 60 + m;
};

export const idParamSchema = z.object({ id });
export const registerSchema = z.object({ full_name: fullName, email, password });
export const loginSchema = z.object({
  email,
  password: z
    .string()
    .min(1, 'is required')
    .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'must be at most 72 bytes'),
});
export const doctorsQuerySchema = z.object({ specialty_id: optionalId });
export const createBookingSchema = z.object({ slot_id: id });
export const addDoctorSchema = z.object({
  full_name: fullName,
  email,
  password,
  specialty_id: id,
});
export const updateDoctorSchema = z
  .object({ full_name: fullName.optional(), specialty_id: id.optional() })
  .refine((value) => value.full_name !== undefined || value.specialty_id !== undefined, {
    message: 'provide full_name and/or specialty_id',
  });
export const createSlotSchema = z.object({
  doctor_id: id,
  start_time: isoDate,
  end_time: isoDate,
});
export const updateSlotSchema = z.object({ start_time: isoDate, end_time: isoDate });
export const generateSlotsSchema = z
  .object({
    doctor_id: id,
    start_date: dateOnly,
    weeks: z.coerce.number().int().min(1).max(8).default(1),
    days_of_week: z
      .array(z.coerce.number().int().min(0).max(6))
      .min(1, 'select at least one day')
      .max(7)
      .transform((days) => [...new Set(days)].sort((a, b) => a - b)),
    start_time: timeOfDay,
    end_time: timeOfDay,
    duration_minutes: z.coerce.number().int().min(5).max(240).default(30),
    timezone_offset_minutes: z.coerce.number().int().min(-840).max(840).default(0),
  })
  .refine((v) => toMinutes(v.end_time) > toMinutes(v.start_time), {
    path: ['end_time'],
    message: 'must be after start_time',
  })
  .refine((v) => toMinutes(v.end_time) - toMinutes(v.start_time) >= v.duration_minutes, {
    path: ['duration_minutes'],
    message: 'must fit within the daily time range',
  });
export const followUpSchema = z.object({ patient_id: id, slot_id: id });
