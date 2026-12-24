-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "clinic";

-- CreateTable
CREATE TABLE "clinic"."users" (
    "user_id" BIGSERIAL NOT NULL,
    "full_name" VARCHAR(120) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "auth_id" UUID,
    "role" VARCHAR(20) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "clinic"."specialties" (
    "specialty_id" BIGSERIAL NOT NULL,
    "specialty_name" VARCHAR(100) NOT NULL,

    CONSTRAINT "specialties_pkey" PRIMARY KEY ("specialty_id")
);

-- CreateTable
CREATE TABLE "clinic"."patients" (
    "patient_id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,

    CONSTRAINT "patients_pkey" PRIMARY KEY ("patient_id")
);

-- CreateTable
CREATE TABLE "clinic"."doctors" (
    "doctor_id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,
    "specialty_id" BIGINT NOT NULL,
    "is_bookable" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "doctors_pkey" PRIMARY KEY ("doctor_id")
);

-- CreateTable
CREATE TABLE "clinic"."appointment_slots" (
    "slot_id" BIGSERIAL NOT NULL,
    "doctor_id" BIGINT NOT NULL,
    "start_time" TIMESTAMPTZ(6) NOT NULL,
    "end_time" TIMESTAMPTZ(6) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'Available',

    CONSTRAINT "appointment_slots_pkey" PRIMARY KEY ("slot_id")
);

-- CreateTable
CREATE TABLE "clinic"."bookings" (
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
CREATE UNIQUE INDEX "users_email_key" ON "clinic"."users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_auth_id_key" ON "clinic"."users"("auth_id");

-- CreateIndex
CREATE UNIQUE INDEX "specialties_specialty_name_key" ON "clinic"."specialties"("specialty_name");

-- CreateIndex
CREATE UNIQUE INDEX "patients_user_id_key" ON "clinic"."patients"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "doctors_user_id_key" ON "clinic"."doctors"("user_id");

-- CreateIndex
CREATE INDEX "doctors_specialty_id_idx" ON "clinic"."doctors"("specialty_id");

-- CreateIndex
CREATE INDEX "appointment_slots_doctor_id_start_time_idx" ON "clinic"."appointment_slots"("doctor_id", "start_time");

-- CreateIndex
CREATE INDEX "bookings_patient_id_idx" ON "clinic"."bookings"("patient_id");

-- CreateIndex
CREATE INDEX "bookings_slot_id_idx" ON "clinic"."bookings"("slot_id");

-- AddForeignKey
ALTER TABLE "clinic"."patients" ADD CONSTRAINT "patients_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "clinic"."users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clinic"."doctors" ADD CONSTRAINT "doctors_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "clinic"."users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clinic"."doctors" ADD CONSTRAINT "doctors_specialty_id_fkey" FOREIGN KEY ("specialty_id") REFERENCES "clinic"."specialties"("specialty_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clinic"."appointment_slots" ADD CONSTRAINT "appointment_slots_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "clinic"."doctors"("doctor_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clinic"."bookings" ADD CONSTRAINT "bookings_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "clinic"."patients"("patient_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clinic"."bookings" ADD CONSTRAINT "bookings_slot_id_fkey" FOREIGN KEY ("slot_id") REFERENCES "clinic"."appointment_slots"("slot_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clinic"."bookings" ADD CONSTRAINT "bookings_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "clinic"."users"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Prisma does not model these PostgreSQL integrity features. Keep them in the
-- baseline so a fresh database receives the same booking rules as the live schema.
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA public;

ALTER TABLE "clinic"."users"
    ADD CONSTRAINT "ck_users_role"
    CHECK ("role" IN ('Patient', 'Doctor', 'Administrator'));

ALTER TABLE "clinic"."appointment_slots"
    ADD CONSTRAINT "ck_slots_status"
        CHECK ("status" IN ('Available', 'Disabled')),
    ADD CONSTRAINT "ck_slots_time_order"
        CHECK ("end_time" > "start_time");

ALTER TABLE "clinic"."bookings"
    ADD CONSTRAINT "ck_bookings_status"
        CHECK ("status" IN ('Active', 'Cancelled')),
    ADD CONSTRAINT "ck_bookings_type"
        CHECK ("booking_type" IN ('Normal', 'Follow-up'));

CREATE UNIQUE INDEX "uq_bookings_one_active_per_slot"
    ON "clinic"."bookings" ("slot_id")
    WHERE "status" = 'Active';

ALTER TABLE "clinic"."appointment_slots"
    ADD CONSTRAINT "ex_slots_no_overlap"
    EXCLUDE USING gist (
        "doctor_id" WITH =,
        tstzrange("start_time", "end_time") WITH &&
    )
    WHERE ("status" = 'Available');
