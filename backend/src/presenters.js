/** Shapes database rows into the JSON documented in the SRS (section 11). */
export const presentSlot = ({ slot_id, start_time, end_time }) => ({ slot_id, start_time, end_time });

export const presentDoctor = (doctor) => ({
  doctor_id: doctor.doctor_id,
  full_name: doctor.user.full_name,
  specialty: {
    specialty_id: doctor.specialty.specialty_id,
    specialty_name: doctor.specialty.specialty_name,
  },
});

export const presentBooking = (booking) => ({
  booking_id: booking.booking_id,
  status: booking.status,
  booking_type: booking.booking_type,
  booking_date: booking.booking_date,
  slot: presentSlot(booking.slot),
  doctor: {
    doctor_id: booking.slot.doctor.doctor_id,
    full_name: booking.slot.doctor.user.full_name,
    specialty_name: booking.slot.doctor.specialty.specialty_name,
  },
});

export const presentAdminBooking = (booking) => ({
  ...presentBooking(booking),
  patient: {
    patient_id: booking.patient.patient_id,
    full_name: booking.patient.user.full_name,
    email: booking.patient.user.email,
  },
});

export const presentScheduleBooking = (booking) => ({
  booking_id: booking.booking_id,
  status: booking.status,
  booking_type: booking.booking_type,
  slot: presentSlot(booking.slot),
  patient: { patient_id: booking.patient.patient_id, full_name: booking.patient.user.full_name },
});
