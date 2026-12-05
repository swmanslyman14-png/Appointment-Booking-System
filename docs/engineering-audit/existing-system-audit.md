# Existing System Audit

## Scope and evidence

This audit is based on the complete project SRS supplied as pasted text, the enhancement brief, repository README and docs, checked-in frontend/backend code, Prisma schema/migration, and tests. The separate Phase 3 PDF could not be extracted because the available PDF utility failed to start on this Windows host (Windows DLL relocation error); instructor Phase 3 compliance therefore remains unverified. The SRS is mapped requirement-by-requirement in `requirements-traceability.md`.

## What already works

- Existing React/Vite + Ant Design UI and Express/Prisma/PostgreSQL API are coherent and remain the foundation.
- Patient, doctor and administrator roles have separate protected routes and API middleware.
- Patient flows cover registration/login, doctor and specialty browsing, slot booking and booking cancellation.
- Doctors can inspect schedules and create follow-up bookings for patients related to them.
- Administrators can manage doctors, slots and bookings. Specialties are stored as database rows rather than a UI hardcoded list.
- UI uses an English/Arabic translation catalog, persists language choice, changes document `lang`/`dir`, configures Ant Design locale/direction, and formats dates using the selected locale.
- Backend separates controllers, services, repositories, policies, presenters, validators and transaction handling. Factory, repository, singleton, policy and unit-of-work patterns are documented and implemented.
- PostgreSQL migration includes foreign keys, unique keys, checks, a partial unique active-booking index, and a GiST exclusion constraint preventing overlapping enabled slots for one doctor.
- API and UI code include loading/error/empty states and API error translation; unit and integration test suites exist.

## Defects or gaps identified from code review

- The top navigation was a single horizontal row with no small-screen reflow. This is addressed with responsive header styles.
- The document title stayed English after language changes. It now follows the selected language.
- The global font stack did not explicitly include common Arabic-capable system fonts. A cross-platform fallback stack is now set.
- The bilingual catalog covers the visible application workflows, but user-generated names and specialty values are stored as a single string. Arabic and English labels for the same data entity are not modeled, so fully localized catalog content depends on what administrators enter.
- Appointment availability is represented as manually created discrete slots. Recurring weekly schedules and clinic closures are not requirements in the supplied SRS.
- Patient profile data is intentionally limited to the supplied SRS model; follow-up creation leaves the profile unchanged. No medical-record scope should be inferred.
- A read-only account card now exposes the signed-in user's safe identity and role-specific profile data without adding medical-record or profile-editing scope.
- Dedicated specialty CRUD is absent; specialties are data-driven but appear to be managed through seeded/existing values and doctor references.
- Exact instructor Phase 3 criteria remain unconfirmed until the attached PDF can be read.

## Existing functionality and regression posture

The changes in this pass correct the BR-10 booking-history condition and add its integration regression test, alongside the earlier language-aware title and responsive/font styling. No pages, schema, data or dependencies were replaced. Build/test verification is recorded separately in `testing-report.md`.
