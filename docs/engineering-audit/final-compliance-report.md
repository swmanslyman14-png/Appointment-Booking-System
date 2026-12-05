# Final Compliance Report

## Confirmed from repository evidence

- Existing React, Express, Prisma and PostgreSQL architecture remains in place.
- Supplied SRS requirements FR-01–FR-18, BR-01–BR-10 and NFR-01–NFR-06 are mapped in `requirements-traceability.md`; this is a code-level trace, not a claim that deployment targets have been measured.
- Follow-up eligibility includes prior cancelled bookings, consistent with the SRS wording “previous or existing.”
- One patient cannot hold overlapping active appointments, including across doctors. A patient-row lock serializes concurrent checks. Different patients and different doctors retain independent availability.
- The patient's Upcoming view contains future active bookings. Cancelled and past records remain in History, preserving audit history while preventing cancelled rows from appearing as upcoming appointments.
- The signed-in account card reads the current user's safe database-backed profile via authenticated `GET /auth/me`; it shows no account, patient, doctor or specialty IDs, and the endpoint omits them too.
- Arabic and English catalogs have matching coverage. RTL/LTR layout and Arabic/Unicode password validation are supported; bcrypt's 72-byte UTF-8 limit is enforced consistently.
- Backend unit suite passed (99/99), backend integration suite passed against the dedicated `clinic_test` database (60/60), frontend booking-view tests passed (2/2), frontend production build passed, and translation key parity passed (158/158 in each language in the recorded parity check).

## Limits and open verification

- Registration page and Arabic RTL were visually checked in a local browser. The frontend build still warns about a 710.59 kB minified shared chunk (227.93 kB gzip); the complete page set and mobile sizes were not reviewed.
- Full backend and frontend `npm audit` checks report zero known vulnerabilities.
- The Phase 3 PDF could not be read because of the local PDF runtime failure. Exact instructor-specific criteria and any external GitHub/Jira evidence therefore remain unverified. The SRS pasted by the user was reviewed and traced.
- Performance and availability targets require a representative deployed environment and remain unmeasured.

This report does not claim complete Phase 3 or production compliance. See `testing-report.md` for commands, outcomes and next verification steps.
