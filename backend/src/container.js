import { createAdminController } from './controllers/adminController.js';
import { createAuthController } from './controllers/authController.js';
import { createBookingController } from './controllers/bookingController.js';
import { createCatalogController } from './controllers/catalogController.js';
import { createDoctorController } from './controllers/doctorController.js';
import { BookingFactory } from './patterns/BookingFactory.js';
import { BookingPolicy } from './policies/BookingPolicy.js';
import { SlotPolicy } from './policies/SlotPolicy.js';
import { createRepositories } from './repositories/index.js';
import { TransactionManager } from './repositories/TransactionManager.js';
import { SupabaseAuth } from './security/SupabaseAuth.js';
import { AdminDoctorService } from './services/AdminDoctorService.js';
import { AuthService } from './services/AuthService.js';
import { BookingService } from './services/BookingService.js';
import { CatalogService } from './services/CatalogService.js';
import { DoctorPortalService } from './services/DoctorPortalService.js';
import { SlotAdminService } from './services/SlotAdminService.js';

/**
 * Composition root: the only place that knows which concrete classes are wired
 * together (Dependency Inversion). Services receive collaborators, never create them.
 */
export function buildContainer({ prisma, env, clock }) {
  const repos = createRepositories(prisma);
  const transactions = new TransactionManager(prisma, createRepositories);
  const auth = new SupabaseAuth(env);
  const bookingFactory = new BookingFactory();
  const bookingPolicy = new BookingPolicy(clock);
  const slotPolicy = new SlotPolicy(clock);

  const authService = new AuthService({ repos, transactions, auth });
  const catalogService = new CatalogService({ repos, clock });
  const bookingService = new BookingService({
    repos,
    transactions,
    policy: bookingPolicy,
    bookingFactory,
  });
  const adminDoctorService = new AdminDoctorService({ repos, transactions, auth, clock });
  const slotAdminService = new SlotAdminService({ transactions, policy: slotPolicy });
  const doctorPortalService = new DoctorPortalService({ repos, bookingService });

  return {
    auth,
    repos,
    controllers: {
      auth: createAuthController(authService, auth, env),
      catalog: createCatalogController(catalogService),
      booking: createBookingController(bookingService),
      admin: createAdminController({
        doctorService: adminDoctorService,
        slotService: slotAdminService,
        bookingService,
      }),
      doctor: createDoctorController(doctorPortalService),
    },
  };
}
