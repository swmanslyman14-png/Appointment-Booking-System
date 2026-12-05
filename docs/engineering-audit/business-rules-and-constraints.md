# Business Rules and Constraints

## Explicit rules supported by repository documentation and code

- A patient books an available future slot; the booking is associated with that patient and the actor who created it.
- A slot has start/end timestamps and end must be later than start.
- A doctor cannot have overlapping enabled slots. Adjacent half-open intervals such as 10:00–10:30 and 10:30–11:00 are permitted.
- A slot can have at most one active booking. Cancelled bookings remain history and do not block a later booking.
- A doctor must be bookable; a patient may cancel their own active booking before its start.
- A doctor follow-up requires previous or current booking history between that patient and doctor, plus an available future slot belonging to that doctor. Cancelled prior bookings still establish this history.
- Role access and ownership are enforced on the server. A patient probing another patient's booking receives a not-found response.
- Slot endpoints require ISO timestamps with an offset; displayed times are converted to the user's local timezone.
- UI language selection is Arabic or English, with matching RTL/LTR layout and component locale.

## Essential implied constraints

- Keep the partial unique index and exclusion constraint in the migration; the database must remain the final concurrency guard.
- Keep cancellations and booking history; avoid destructive deletion of referenced records.
- Do not expose patient data in public catalog endpoints or across patient accounts.
- Do not collect clinical history or other sensitive data outside the documented booking workflows.

## Additional direct user requests implemented (outside the SRS)

- A patient cannot hold overlapping active appointments, including at different doctors. Adjacent appointments and overlapping slots for different patients remain allowed. The booking service serializes patient booking checks in a transaction.
- The patient booking page separates upcoming appointments from retained history, so cancelling removes a booking from the upcoming list without deleting the SRS-required history record.
- The signed-in account card displays role-specific information from the current user's database record.

## Current boundary / unverified rules

- Weekly doctor schedules, holidays, clinic opening hours and appointment duration standards are not requirements in the supplied SRS. A slot's administrator-provided start/end defines its duration and availability.
- Rescheduling, payment, insurance, diagnosis, prescriptions and detailed medical records are outside the supplied project's scope.
- Patient profile data must remain unchanged during doctor follow-up creation. The SRS does not require profile editing or multilingual doctor/specialty name fields.
- The complete SRS was supplied as pasted text and mapped in `requirements-traceability.md`. The separate Phase 3 PDF remains unverified due to PDF extraction failure.

## Useful edge cases to preserve

- Same doctor, overlapping active availability: reject at the database layer.
- Different doctors at the same time: allowed.
- Two patients racing for one slot: only one active booking succeeds.
- A cancelled slot: can be booked again while preserving the prior booking record.
- Slot has active booking: cannot be edited/deleted through administrator workflow.
- Slot is in the past or doctor is inactive/unbookable: booking must fail.
- A patient's attempt to cancel another patient's booking: do not reveal its existence.
