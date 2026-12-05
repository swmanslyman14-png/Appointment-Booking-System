# Design patterns used (Phase 3, section 2.3)

| Pattern | Where | Problem it solves |
|---|---|---|
| **Factory Method** (creational) | `backend/src/patterns/BookingFactory.js`, used by `BookingService.createBooking` | A booking is created from two flows (patient booking and doctor follow-up) with different `booking_type`. The factory is the single place that assembles and validates the payload (`status = Active`, creator, ids). `register()` adds a new type without editing existing code (open/closed). |
| **Repository** (structural) | `backend/src/repositories/*` (`SlotRepository`, `BookingRepository`, ...) | Services never import Prisma. All queries live behind domain methods (`findAvailableByDoctor`, `hasActiveRelation`). Services are unit-tested with fake repositories, and `BaseRepository` + `dbErrors.js` translate Prisma/PostgreSQL errors (`P2002`, `23P01`) into domain errors. |
| **Singleton** (creational) | `backend/src/config/prisma.js` | One `PrismaClient` means one connection pool for the whole process. ES modules are evaluated once, so every importer shares the same instance. |

Supporting patterns (mention if asked): **Unit of Work** (`TransactionManager`), **Policy objects**
(`BookingPolicy`, `SlotPolicy`: pure business rules, easy to unit test), **Dependency Injection /
composition root** (`container.js`).

## Likely questions at the defense

* **Why a factory and not just an object literal?** Two callers build bookings; duplicated literals drift apart. One factory keeps the invariants in one place and is unit-tested (`tests/unit/bookingFactory.test.js`).
* **Why Repository on top of Prisma?** To keep business logic independent of the persistence tool and testable without a database (`tests/unit/bookingService.test.js` runs with mocks only).
* **Why is the Singleton safe here?** The client is stateless apart from its pool; creating many clients would exhaust PostgreSQL connections.
* **Where is double booking prevented?** Not only in code: the partial unique index `uq_bookings_one_active_per_slot` decides concurrent requests (`tests/integration/booking.test.js`, concurrency test).
