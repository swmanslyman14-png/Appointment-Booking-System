import { ERROR_CODES, SLOT_STATUS } from '../constants.js';
import { ConflictError, NotFoundError, ValidationError, overlapConflictFrom } from '../errors/index.js';

const MAX_GENERATED_SLOTS = 200;

const parseTimeMinutes = (hhmm) => {
  const [hours, minutes] = hhmm.split(':').map(Number);
  return hours * 60 + minutes;
};

function buildWeeklyCandidates({
  start_date,
  weeks,
  days_of_week,
  start_time,
  end_time,
  duration_minutes,
  timezone_offset_minutes,
}) {
  const [year, month, day] = start_date.split('-').map(Number);
  const daySet = new Set(days_of_week);
  const startMinutes = parseTimeMinutes(start_time);
  const endMinutes = parseTimeMinutes(end_time);
  const candidates = [];

  for (let offset = 0; offset < weeks * 7; offset += 1) {
    const dayDate = new Date(Date.UTC(year, month - 1, day + offset));
    if (!daySet.has(dayDate.getUTCDay())) continue;

    for (let cursor = startMinutes; cursor + duration_minutes <= endMinutes; cursor += duration_minutes) {
      const startMs = dayDate.getTime() + (cursor + timezone_offset_minutes) * 60_000;
      candidates.push({
        start_time: new Date(startMs),
        end_time: new Date(startMs + duration_minutes * 60_000),
      });
    }
  }
  return candidates;
}

const presentSlot = (slot) => ({
  slot_id: slot.slot_id,
  doctor_id: slot.doctor_id,
  start_time: slot.start_time,
  end_time: slot.end_time,
  status: slot.status,
});

export class SlotAdminService {
  constructor({ transactions, policy }) {
    this.transactions = transactions;
    this.policy = policy;
  }

  /** Admin view of one doctor's enabled slots, each with its active booking (read only). */
  listByDoctor(doctorId) {
    return this.transactions.run(async (repos) => {
      const doctor = await repos.doctors.findById(doctorId);
      if (!doctor) throw new NotFoundError(ERROR_CODES.DOCTOR_NOT_FOUND, 'Doctor not found');
      const slots = await repos.slots.findScheduleByDoctor(doctorId);
      return {
        doctor_id: doctorId,
        slots: slots.map((slot) => {
          const [active] = slot.bookings;
          return {
            ...presentSlot(slot),
            booking: active
              ? { booking_id: active.booking_id, patient: { full_name: active.patient.user.full_name } }
              : null,
          };
        }),
      };
    });
  }

  /** FR-12 */
  async create({ doctor_id, start_time, end_time }) {
    this.policy.assertValidRange(start_time, end_time);
    try {
      return await this.transactions.run(async (repos) => {
        const doctor = await repos.doctors.findById(doctor_id);
        if (!doctor) throw new NotFoundError(ERROR_CODES.DOCTOR_NOT_FOUND, 'Doctor not found');
        if (!doctor.is_bookable) {
          throw new ConflictError(ERROR_CODES.DOCTOR_NOT_BOOKABLE, 'This doctor is not bookable');
        }
        await repos.doctors.lockById(doctor_id);
        await this.#assertNoOverlap(repos, { doctorId: doctor_id, start_time, end_time });
        const slot = await repos.slots.create({ doctor_id, start_time, end_time });
        return { slot_id: slot.slot_id, status: slot.status };
      });
    } catch (error) {
      throw overlapConflictFrom(error);
    }
  }

  /** Generates concrete weekly slots from a template, skipping past or overlapping times. */
  async generateWeekly(input) {
    const candidates = buildWeeklyCandidates(input);
    if (candidates.length === 0) {
      throw new ValidationError('No appointment times match this schedule', [
        { field: 'days_of_week', message: 'no dates match the selected days in this range' },
      ]);
    }
    if (candidates.length > MAX_GENERATED_SLOTS) {
      throw new ValidationError(`Too many appointment times requested (maximum ${MAX_GENERATED_SLOTS})`, [
        { field: 'weeks', message: `reduce weeks, days, or range to at most ${MAX_GENERATED_SLOTS} slots` },
      ]);
    }
    const { doctor_id } = input;
    try {
      return await this.transactions.run(async (repos) => {
        const doctor = await repos.doctors.findById(doctor_id);
        if (!doctor) throw new NotFoundError(ERROR_CODES.DOCTOR_NOT_FOUND, 'Doctor not found');
        if (!doctor.is_bookable) {
          throw new ConflictError(ERROR_CODES.DOCTOR_NOT_BOOKABLE, 'This doctor is not bookable');
        }
        await repos.doctors.lockById(doctor_id);

        const futureCandidates = candidates.filter((candidate) => this.policy.isInFuture(candidate.start_time));
        const skipped_past = candidates.length - futureCandidates.length;

        let existing = [];
        if (futureCandidates.length > 0) {
          existing = await repos.slots.findOverlapping({
            doctorId: doctor_id,
            startTime: futureCandidates[0].start_time,
            endTime: futureCandidates[futureCandidates.length - 1].end_time,
          });
        }

        const toCreate = [];
        let skipped_overlap = 0;
        for (const candidate of futureCandidates) {
          const overlaps = existing.some(
            (slot) =>
              new Date(slot.start_time) < candidate.end_time &&
              new Date(slot.end_time) > candidate.start_time
          );
          if (overlaps) {
            skipped_overlap += 1;
            continue;
          }
          toCreate.push({ doctor_id, ...candidate });
        }

        const created = toCreate.length > 0 ? await repos.slots.createManyAndReturn(toCreate) : [];

        return {
          doctor_id,
          created_count: created.length,
          skipped_overlap,
          skipped_past,
          slots: created.map(presentSlot),
        };
      });
    } catch (error) {
      throw overlapConflictFrom(error);
    }
  }

  /**
   * FR-13: unbooked slots only. A slot that has cancelled-booking history keeps its
   * history by being disabled and replaced (UC-13) instead of being rewritten.
   */
  async update(slotId, { start_time, end_time }) {
    this.policy.assertValidRange(start_time, end_time);
    try {
      return await this.transactions.run(async (repos) => {
        const slot = await this.#loadLockedForEdit(repos, slotId);
        this.policy.assertEditable(slot);
        await this.#assertNoOverlap(repos, {
          doctorId: slot.doctor_id,
          start_time,
          end_time,
          excludeSlotId: slot.slot_id,
        });
        if (slot.bookings.length === 0) {
          return presentSlot(await repos.slots.update(slot.slot_id, { start_time, end_time }));
        }
        await repos.slots.update(slot.slot_id, { status: SLOT_STATUS.DISABLED });
        const replacement = await repos.slots.create({
          doctor_id: slot.doctor_id,
          start_time,
          end_time,
        });
        return presentSlot(replacement);
      });
    } catch (error) {
      throw overlapConflictFrom(error);
    }
  }

  /** FR-14 / BR-07: delete when no history references the slot, otherwise disable it. */
  remove(slotId) {
    return this.transactions.run(async (repos) => {
      const slot = await repos.slots.findById(slotId);
      if (!slot) throw new NotFoundError(ERROR_CODES.SLOT_NOT_FOUND, 'Slot not found');
      if (this.policy.hasActiveBooking(slot)) {
        throw new ConflictError(
          ERROR_CODES.SLOT_HAS_ACTIVE_BOOKING,
          'A slot with an active booking cannot be removed'
        );
      }
      if (slot.bookings.length > 0) {
        await repos.slots.update(slotId, { status: SLOT_STATUS.DISABLED });
        return { slot_id: slotId, result: 'disabled' };
      }
      await repos.slots.delete(slotId);
      return { slot_id: slotId, result: 'deleted' };
    });
  }

  /**
   * Serialises schedule changes per doctor: read once to learn the doctor, take the
   * doctor lock, then re-read so the editability checks see the state committed by
   * whoever held the lock before us.
   */
  async #loadLockedForEdit(repos, slotId) {
    const probe = await repos.slots.findById(slotId);
    if (!probe) return null;
    await repos.doctors.lockById(probe.doctor_id);
    return repos.slots.findById(slotId);
  }

  async #assertNoOverlap(repos, { doctorId, start_time, end_time, excludeSlotId }) {
    const clashes = await repos.slots.findOverlapping({
      doctorId,
      startTime: start_time,
      endTime: end_time,
      excludeSlotId,
    });
    if (clashes.length > 0) {
      throw new ConflictError(ERROR_CODES.SLOT_OVERLAP, 'This time overlaps another slot for the doctor');
    }
  }
}
