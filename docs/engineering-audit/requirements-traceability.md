# Requirements Traceability

## Evidence

The complete project SRS was supplied as pasted text and reviewed in this turn. The instructor's Phase 3 PDF is still not readable in this environment: Poppler could not start because of a Windows DLL relocation error. Repository Phase 3 guides (`FRONTEND_INTEGRATION.md`, `DESIGN_PATTERNS.md`, `AGILE_WORKFLOW.md`) provide partial evidence, but not the complete instructor document. Requirements below trace the supplied SRS plus the user's direct Arabic/English requirement; they do not claim complete Phase 3 compliance.

## Functional requirements

| ID | Requirement | Implementation evidence | Status / verification |
|---|---|---|---|
| FR-01 | Patient registration with name, email, password | `AuthService.register`, `/auth/register`, `Register.jsx`, user/patient transaction | Implemented; unit/integration tests exist; full suite blocked by missing dependencies. |
| FR-02 | All provisioned roles sign in | `AuthService.login`, token service, `/auth/login`, `Login.jsx` | Implemented; invalid credentials share generic error; test execution limited. |
| FR-03 | Sign out/end client session | `AuthContext.logout`, `api.logout`, authenticated `POST /auth/logout` | Implemented as client token discard; JWT remains cryptographically valid until expiry if copied elsewhere. No server-side revocation store. |
| FR-04 | List doctors and specialties | Catalog service/controller/routes, `DoctorsList.jsx` | Implemented; list is sourced from database. |
| FR-05 | Filter doctors by specialty | `GET /doctors?specialty_id=`, `DoctorsList.jsx` | Implemented; database-backed filter. |
| FR-06 | Show future available slots for selected doctor | doctor slot service/route, `DoctorSlots.jsx` | Implemented; future/available/unbooked slots are filtered. |
| FR-07 | Patient books an available slot | booking route/service/policy/factory, patient slot page | Implemented; availability is checked in transaction and protected by DB unique index. |
| FR-08 | Patient views own bookings with doctor/date/time/status | booking `listMine`, `/bookings/my`, `MyBookings.jsx` | Implemented; lookup keyed by authenticated patient. |
| FR-09 | Patient cancels own booking before start | booking `cancel`, `BookingPolicy`, `MyBookings.jsx` | Implemented; ownership and future/active state enforced server-side. |
| FR-10 | Admin adds doctor with name and specialty | admin doctor service/routes/page | Implemented; specialty must exist and role is server-checked. |
| FR-11 | Admin removes doctor if no active/future booking | admin doctor service, `is_bookable` soft-removal | Implemented; history retained. |
| FR-12 | Admin adds appointment slots | slot admin service/routes/page and `SlotPolicy` | Implemented; future time/order and overlap enforced. |
| FR-13 | Admin edits unbooked slots | slot admin service/routes/page | Implemented; booked slots reject direct edits; history-preserving path supported. |
| FR-14 | Delete or disable unbooked slots | slot admin service/routes/page | Implemented; rows with history are disabled to preserve references. |
| FR-15 | Admin sees all bookings with patient, doctor, date/time/status | booking list-all and admin page | Implemented; route restricted to administrator. |
| FR-16 | Validate inputs and show clear errors | Zod schemas, validate middleware, error handler, translated UI errors | Implemented; backend unit coverage passed after dependency updates. Integration behavior still needs database-backed verification. |
| FR-17 | Doctor sees own schedule and patient bookings read-only | `DoctorPortalService`, doctor-only routes, `DoctorSchedule.jsx` | Implemented; doctor id derives from token, no write endpoints for schedule. |
| FR-18 | Doctor follow-up for own patient on own free future slot; patient profile unchanged | `DoctorPortalService`, booking service, doctor patient/follow-up pages | Implemented and corrected this turn: prior cancelled booking history now qualifies, matching “previous or existing.” Added an integration regression test; not run because DB/dependencies unavailable. |

## Business rules and non-functional requirements

| ID | Requirement | Evidence | Status / limitation |
|---|---|---|---|
| BR-01 | Patient signed in before booking | Authenticated patient route | Implemented. |
| BR-02 | Each slot belongs to one doctor | Required `AppointmentSlot.doctor_id` FK | Implemented. |
| BR-03 | At most one active booking per slot | Partial unique SQL index | Implemented at database level. |
| BR-04 | Past slots cannot be booked | `BookingPolicy.assertSlotBookable` | Implemented. |
| BR-05 | Patient sees/cancels own future active bookings | patient-scoped query and policy | Implemented. |
| BR-06 | Admin manages center; doctor limited to own schedule/follow-up | role middleware and doctor token identity | Implemented by route/service inspection. |
| BR-07 | Active booked slot cannot be deleted directly | `SlotPolicy` and slot admin service | Implemented. |
| BR-08 | Every doctor has one specialty | required FK `Doctor.specialty_id` | Implemented. |
| BR-09 | Same-doctor time ranges do not overlap | PostgreSQL GiST exclusion constraint | Implemented; different doctors may overlap. |
| BR-10 | Follow-up needs same-doctor booking history and own future free slot | service relationship/slot checks | Implemented; prior cancelled history is now included. |
| Additional user requirement | One patient must not book overlapping appointments, including at different doctors | Booking service checks active booking ranges; patient row is locked in the transaction to serialize concurrent attempts | Implemented; unit test passes; integration regressions added but not run. Different patients can still book the same time with different doctors. |
| NFR-01 | Doctor results within 2 seconds | No performance benchmark or monitoring evidence | Unverified; requires representative deployed environment. |
| NFR-02 | Booking completes within 3 seconds | No performance benchmark evidence | Unverified; requires load/latency measurement. |
| NFR-03 | Deny unauthorized booking/schedule/admin access | JWT middleware, RBAC and ownership policies | Implemented by inspection; test suite not fully runnable here. |
| NFR-04 | 99% monthly availability after deployment | Deployment/uptime evidence not supplied | Unverified; operational target. |
| NFR-05 | Patient reaches selection within 3 navigation steps | Doctors → doctor slots → confirm booking | Satisfied by current navigation flow for signed-in patients. |
| NFR-06 | Prevent concurrent double booking | partial unique index and integration concurrency test | DB control implemented; integration suite not run here. |

## Direct user requirement: Arabic and English

Both translation catalogs contain the same 158 keys (parity check passed). RTL/LTR, Ant Design locale, language persistence, localized date/time formatting, translated browser title, and responsive shell support are present. Password validation accepts Unicode letters and numbers and mirrors bcrypt's 72-byte UTF-8 limit. Doctor and specialty names are stored as single database strings and are displayed as entered; translated labels for those records are outside the supplied SRS data model.

The patient booking screen defaults to future active bookings and places cancelled or past bookings in a separate history tab. Cancellation records remain stored and visible in history, as required by the SRS. This resolves the reported confusion: a cancelled row is no longer mixed into the upcoming list.

## Additional requested account card

The header account control opens an account card backed by authenticated `GET /auth/me`. It shows the current user's name, email and role; doctors also see specialty and bookable status. No account, patient, doctor or specialty ID is exposed by the card or profile endpoint. The API excludes credentials. The existing profile integration test covers the role-specific profile and password exclusion; integration execution is subject to the environment limitations in `testing-report.md`.

## Phase 3 evidence not established

The checked-in guides support the architecture/pattern, frontend states, and team workflow rows, but the exact full Phase 3 requirements and external Jira/GitHub evidence remain unverified. See `final-compliance-report.md`.
