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
export const followUpSchema = z.object({ patient_id: id, slot_id: id });
