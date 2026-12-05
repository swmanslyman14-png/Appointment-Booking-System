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
import { PasswordService } from './security/PasswordService.js';
import { TokenService } from './security/TokenService.js';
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
  const passwords = new PasswordService(env.BCRYPT_ROUNDS);
  const tokens = new TokenService({ secret: env.JWT_SECRET, expiresIn: env.JWT_EXPIRES_IN });
  const bookingFactory = new BookingFactory();
  const bookingPolicy = new BookingPolicy(clock);
  const slotPolicy = new SlotPolicy(clock);

  const authService = new AuthService({ repos, transactions, passwords, tokens });
  const catalogService = new CatalogService({ repos, clock });
  const bookingService = new BookingService({
    repos,
    transactions,
    policy: bookingPolicy,
    bookingFactory,
  });
  const adminDoctorService = new AdminDoctorService({ repos, transactions, passwords, clock });
  const slotAdminService = new SlotAdminService({ transactions, policy: slotPolicy });
  const doctorPortalService = new DoctorPortalService({ repos, bookingService });

  return {
    tokens,
    controllers: {
      auth: createAuthController(authService),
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
