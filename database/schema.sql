-- =============================================================================
-- Multi-Doctor Medical Appointment Booking System  --  PostgreSQL schema
--
-- PART 1 is the schema exactly as written in SRS section 8.4 (tables, columns,
-- constraints and indexes are NOT changed, so the ERD stays valid).
-- PART 2 is new: triggers that close the gaps found while testing PART 1.
-- Tested on PostgreSQL 16.
-- =============================================================================

-- =============================================================================
-- PART 1: original schema (SRS 8.4)
-- =============================================================================
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE Users (
    user_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role VARCHAR(20) NOT NULL
        CHECK (role IN ('Patient', 'Doctor', 'Administrator')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE Patients (
    patient_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE REFERENCES Users(user_id)
);

CREATE TABLE Specialties (
    specialty_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    specialty_name VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE Doctors (
    doctor_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE REFERENCES Users(user_id),
    specialty_id BIGINT NOT NULL REFERENCES Specialties(specialty_id),
    is_bookable BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE Appointment_Slots (
    slot_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    doctor_id BIGINT NOT NULL REFERENCES Doctors(doctor_id),
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'Available'
        CHECK (status IN ('Available', 'Disabled')),
    CHECK (end_time > start_time),
    EXCLUDE USING gist (
        doctor_id WITH =,
        tstzrange(start_time, end_time, '[)') WITH &&
    ) WHERE (status = 'Available')
);

CREATE TABLE Bookings (
    booking_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    patient_id BIGINT NOT NULL REFERENCES Patients(patient_id),
    slot_id BIGINT NOT NULL REFERENCES Appointment_Slots(slot_id),
    created_by_user_id BIGINT NOT NULL REFERENCES Users(user_id),
    booking_date TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(20) NOT NULL DEFAULT 'Active'
        CHECK (status IN ('Active', 'Cancelled')),
    booking_type VARCHAR(20) NOT NULL DEFAULT 'Normal'
        CHECK (booking_type IN ('Normal', 'Follow-up'))
);

-- A slot can have only one active booking at a time.
CREATE UNIQUE INDEX uq_one_active_booking_per_slot
    ON Bookings(slot_id)
    WHERE status = 'Active';

-- Useful lookup indexes.
CREATE INDEX idx_slots_doctor_start
    ON Appointment_Slots(doctor_id, start_time);

CREATE INDEX idx_bookings_patient
    ON Bookings(patient_id);

CREATE INDEX idx_bookings_slot
    ON Bookings(slot_id);

-- =============================================================================
-- PART 2: additional protection (triggers only, no table changes)
-- =============================================================================

-- 2.1  Profile rows must match the account role
--      A Patients row needs a Users.role = 'Patient'; a Doctors row needs 'Doctor'.
CREATE OR REPLACE FUNCTION trg_check_profile_role() RETURNS trigger AS $$
DECLARE
    expected_role TEXT := TG_ARGV[0];
    actual_role   TEXT;
BEGIN
    SELECT role INTO actual_role FROM Users WHERE user_id = NEW.user_id;
    IF actual_role IS DISTINCT FROM expected_role THEN
        RAISE EXCEPTION 'User % has role %, but a % profile requires role %',
            NEW.user_id, actual_role, TG_TABLE_NAME, expected_role
            USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER patients_role_check
    BEFORE INSERT OR UPDATE OF user_id ON Patients
    FOR EACH ROW EXECUTE FUNCTION trg_check_profile_role('Patient');

CREATE TRIGGER doctors_role_check
    BEFORE INSERT OR UPDATE OF user_id ON Doctors
    FOR EACH ROW EXECUTE FUNCTION trg_check_profile_role('Doctor');

-- 2.2  BR-07: a slot with an Active booking cannot be disabled, moved or
--      reassigned to another doctor.
CREATE OR REPLACE FUNCTION trg_protect_booked_slot() RETURNS trigger AS $$
BEGIN
    IF (NEW.status     IS DISTINCT FROM OLD.status AND NEW.status = 'Disabled')
       OR NEW.start_time IS DISTINCT FROM OLD.start_time
       OR NEW.end_time   IS DISTINCT FROM OLD.end_time
       OR NEW.doctor_id  IS DISTINCT FROM OLD.doctor_id THEN
        IF EXISTS (SELECT 1 FROM Bookings
                   WHERE slot_id = OLD.slot_id AND status = 'Active') THEN
            RAISE EXCEPTION 'Slot % has an active booking and cannot be changed or disabled',
                OLD.slot_id USING ERRCODE = 'restrict_violation';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER slots_protect_booked
    BEFORE UPDATE ON Appointment_Slots
    FOR EACH ROW EXECUTE FUNCTION trg_protect_booked_slot();

-- 2.3  A new Active booking must use an Available, future slot of a bookable
--      doctor (BR-04), and its creator must be allowed to create it:
--        Normal    -> created by the patient's own user account
--        Follow-up -> created by the user account of the slot's own doctor (BR-10)
--      (BR-10 "patient already has a booking with this doctor" stays in the
--       application layer, as described in SRS 8.6.)
CREATE OR REPLACE FUNCTION trg_check_booking() RETURNS trigger AS $$
DECLARE
    s_status    TEXT;
    s_start     TIMESTAMPTZ;
    s_doctor    BIGINT;
    d_bookable  BOOLEAN;
    d_user      BIGINT;
    p_user      BIGINT;
BEGIN
    SELECT user_id INTO p_user FROM Patients WHERE patient_id = NEW.patient_id;
    SELECT s.status, s.start_time, s.doctor_id, d.is_bookable, d.user_id
      INTO s_status, s_start, s_doctor, d_bookable, d_user
      FROM Appointment_Slots s JOIN Doctors d ON d.doctor_id = s.doctor_id
     WHERE s.slot_id = NEW.slot_id;

    -- creator rules apply to every new booking row
    IF TG_OP = 'INSERT' THEN
        IF NEW.booking_type = 'Normal' AND NEW.created_by_user_id <> p_user THEN
            RAISE EXCEPTION 'A normal booking must be created by the patient''s own account'
                USING ERRCODE = 'check_violation';
        END IF;
        IF NEW.booking_type = 'Follow-up' AND NEW.created_by_user_id <> d_user THEN
            RAISE EXCEPTION 'A follow-up must be created by the doctor who owns the slot'
                USING ERRCODE = 'check_violation';
        END IF;
    END IF;

    -- availability rules apply whenever a booking becomes Active
    IF NEW.status = 'Active'
       AND (TG_OP = 'INSERT'
            OR OLD.status <> 'Active'
            OR OLD.slot_id <> NEW.slot_id) THEN
        IF s_status <> 'Available' THEN
            RAISE EXCEPTION 'Slot % is not available', NEW.slot_id
                USING ERRCODE = 'check_violation';
        END IF;
        IF s_start <= CURRENT_TIMESTAMP THEN
            RAISE EXCEPTION 'Slot % is in the past', NEW.slot_id
                USING ERRCODE = 'check_violation';
        END IF;
        IF NOT d_bookable THEN
            RAISE EXCEPTION 'Doctor of slot % is not bookable', NEW.slot_id
                USING ERRCODE = 'check_violation';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER bookings_check
    BEFORE INSERT OR UPDATE OF status, slot_id ON Bookings
    FOR EACH ROW EXECUTE FUNCTION trg_check_booking();
