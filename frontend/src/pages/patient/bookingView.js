/** Split the full audit trail into future active appointments and retained history. */
export function splitBookings(bookings, now = Date.now()) {
  return bookings.reduce(
    (groups, booking) => {
      const start = Date.parse(booking.slot?.start_time);
      if (booking.status === 'Active' && Number.isFinite(start) && start > now) {
        groups.upcoming.push(booking);
      } else {
        groups.history.push(booking);
      }
      return groups;
    },
    { upcoming: [], history: [] }
  );
}
