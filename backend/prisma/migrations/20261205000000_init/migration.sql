-- ============================================================================
-- Initial schema: Medical Appointment Booking System
-- Part 1: tables / keys / indexes (same DDL Prisma generates from schema.prisma)
-- Part 2: hand-written integrity rules Prisma cannot model (raw SQL, keep them!)
-- ============================================================================

-- Required by the exclusion constraint below (lets a gist index combine "=" on a
-- bigint with "&&" on a range).
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- ---------------------------------------------------------------------------
-- Part 1: tables
-- ---------------------------------------------------------------------------

-- CreateTable
CREATE TABLE "users" (
    "user_id" BIGSERIAL NOT NULL,
    "full_name" VARCHAR(120) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "role" VARCHAR(20) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "specialties" (
    "specialty_id" BIGSERIAL NOT NULL,
    "specialty_name" VARCHAR(100) NOT NULL,

    CONSTRAINT "specialties_pkey" PRIMARY KEY ("specialty_id")
);

-- CreateTable
CREATE TABLE "patients" (
    "patient_id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,

    CONSTRAINT "patients_pkey" PRIMARY KEY ("patient_id")
);

-- CreateTable
CREATE TABLE "doctors" (
    "doctor_id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,
    "specialty_id" BIGINT NOT NULL,
    "is_bookable" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "doctors_pkey" PRIMARY KEY ("doctor_id")
);

-- CreateTable
CREATE TABLE "appointment_slots" (
    "slot_id" BIGSERIAL NOT NULL,
    "doctor_id" BIGINT NOT NULL,
    "start_time" TIMESTAMPTZ(6) NOT NULL,
    "end_time" TIMESTAMPTZ(6) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'Available',

    CONSTRAINT "appointment_slots_pkey" PRIMARY KEY ("slot_id")
);

-- CreateTable
CREATE TABLE "bookings" (
    "booking_id" BIGSERIAL NOT NULL,
    "patient_id" BIGINT NOT NULL,
    "slot_id" BIGINT NOT NULL,
    "created_by_user_id" BIGINT NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'Active',
    "booking_type" VARCHAR(20) NOT NULL DEFAULT 'Normal',
    "booking_date" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bookings_pkey" PRIMARY KEY ("booking_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "specialties_specialty_name_key" ON "specialties"("specialty_name");

-- CreateIndex
CREATE UNIQUE INDEX "patients_user_id_key" ON "patients"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "doctors_user_id_key" ON "doctors"("user_id");

-- CreateIndex
CREATE INDEX "doctors_specialty_id_idx" ON "doctors"("specialty_id");

-- CreateIndex
CREATE INDEX "appointment_slots_doctor_id_start_time_idx" ON "appointment_slots"("doctor_id", "start_time");

-- CreateIndex
CREATE INDEX "bookings_patient_id_idx" ON "bookings"("patient_id");

-- CreateIndex
CREATE INDEX "bookings_slot_id_idx" ON "bookings"("slot_id");

-- AddForeignKey
ALTER TABLE "patients" ADD CONSTRAINT "patients_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "doctors" ADD CONSTRAINT "doctors_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "doctors" ADD CONSTRAINT "doctors_specialty_id_fkey" FOREIGN KEY ("specialty_id") REFERENCES "specialties"("specialty_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "appointment_slots" ADD CONSTRAINT "appointment_slots_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctors"("doctor_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patients"("patient_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_slot_id_fkey" FOREIGN KEY ("slot_id") REFERENCES "appointment_slots"("slot_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Part 2: integrity rules written in raw SQL (Prisma cannot express these)
-- ---------------------------------------------------------------------------

-- Domain value checks (the API contract uses 'Follow-up', which is not a legal
-- Prisma enum identifier, so these are CHECKs on plain strings).
ALTER TABLE "users"
    ADD CONSTRAINT "ck_users_role" CHECK ("role" IN ('Patient', 'Doctor', 'Administrator'));

ALTER TABLE "appointment_slots"
    ADD CONSTRAINT "ck_slots_status" CHECK ("status" IN ('Available', 'Disabled')),
    ADD CONSTRAINT "ck_slots_time_order" CHECK ("end_time" > "start_time");

ALTER TABLE "bookings"
    ADD CONSTRAINT "ck_bookings_status" CHECK ("status" IN ('Active', 'Cancelled')),
    ADD CONSTRAINT "ck_bookings_type" CHECK ("booking_type" IN ('Normal', 'Follow-up'));

-- (1) Partial unique index: at most ONE Active booking per slot. Cancelled bookings
-- are history and are not constrained, so a cancelled slot can be booked again.
-- This is what resolves two patients booking the same slot at the same instant
-- (NFR-06): the loser gets SQLSTATE 23505, which Prisma reports as P2002.
CREATE UNIQUE INDEX "uq_bookings_one_active_per_slot"
    ON "bookings" ("slot_id")
    WHERE "status" = 'Active';

-- (2) Exclusion constraint: a doctor cannot have two overlapping *enabled* slots.
-- Ranges are half-open [start, end), so back-to-back slots (10:00-10:30, 10:30-11:00)
-- are allowed. Only 'Available' slots take part: editing a slot with booking history
-- first marks the old row 'Disabled' and then inserts the replacement, which may
-- legitimately overlap the old (now disabled) time. Violations raise SQLSTATE 23P01.
-- The constraint is NOT DEFERRABLE, so it is checked at statement time.
ALTER TABLE "appointment_slots"
    ADD CONSTRAINT "ex_slots_no_overlap"
    EXCLUDE USING gist (
        "doctor_id" WITH =,
        tstzrange("start_time", "end_time") WITH &&
    )
    WHERE ("status" = 'Available');
