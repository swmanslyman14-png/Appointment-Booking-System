# Architecture Review

## Current architecture

- Frontend: React 18, Vite, React Router and Ant Design. Language state is provided through `LanguageContext`; authentication state is provided through `AuthContext`; API calls are centralized in `services/api.js`.
- Backend: Express routes/controllers call application services. Services depend on repositories and policies supplied through `container.js`; Prisma is isolated in repository/config modules. `TransactionManager` coordinates transactional repositories.
- Persistence: Prisma schema plus a hand-maintained PostgreSQL migration for partial indexes and an exclusion constraint Prisma cannot represent directly.

## SOLID assessment

- **Single responsibility:** Generally good separation between transport, application, policy and persistence. Some page components still combine query state, form state and rendering, which is proportionate for this application.
- **Open/closed:** The booking factory allows booking types to be registered without duplicating the booking insert workflow. Data-driven specialty rows avoid a fixed code-level list.
- **Liskov substitution:** Repository boundaries and injected fakes support substituting test doubles; no contrary inheritance structure was found.
- **Interface segregation:** Services receive repository collections and focused policy/factory collaborators. The JavaScript project has no formal interfaces; keep contracts narrow and documented.
- **Dependency inversion:** Services receive collaborators through the composition root and do not instantiate Prisma directly.

## Data integrity and security

The database supports essential slot/booking uniqueness and overlap rules, while services enforce slot state, time, bookability, ownership and cancellation constraints. API validation, role checks, auth rate limiting, Helmet, CORS configuration, payload size limits and non-probing booking ownership behavior are present. Continue to treat migration SQL as authoritative for custom constraints and do not regenerate it from Prisma schema alone.

Patient booking requests now lock the patient row inside the booking transaction before checking active appointment ranges. This serializes concurrent requests by the same patient; the check uses half-open interval overlap, so adjacent appointments remain valid. The existing slot-level partial unique index continues to protect races between different patients trying to book the same slot.

## Proportionate improvements made

- Improved shell responsiveness without introducing a new component library or replacing Ant Design.
- Kept localization state as the single source for document title, `lang`, `dir`, component locale and translated content.
- Added a shared font fallback appropriate for Arabic and Latin scripts.

## Architectural gaps / decisions to defer

- Recurring doctor working hours require a documented scheduling model and migration; existing one-off slots do not imply those rules.
- Bilingual names for specialties/doctors require an explicit content model and migration policy. Do not silently translate or overwrite existing names.
- Patient profile fields, specialty administration and rescheduling require confirmation against the source SRS and business model before schema/API expansion.

No framework, database, architecture layer, or dependency was changed.
