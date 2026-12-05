import { Router } from 'express';
import { createAdminRoutes } from './adminRoutes.js';
import { createAuthRoutes } from './authRoutes.js';
import { createBookingRoutes } from './bookingRoutes.js';
import { createCatalogRoutes } from './catalogRoutes.js';
import { createDoctorRoutes } from './doctorRoutes.js';

export const createApiRouter = ({ controllers, authenticate, authLimiter }) => {
  const router = Router();
  router.use('/auth', createAuthRoutes({ controller: controllers.auth, authenticate, authLimiter }));
  router.use('/bookings', createBookingRoutes({ controller: controllers.booking, authenticate }));
  router.use('/admin', createAdminRoutes({ controller: controllers.admin, authenticate }));
  router.use('/doctor', createDoctorRoutes({ controller: controllers.doctor, authenticate }));
  router.use('/', createCatalogRoutes({ controller: controllers.catalog, authenticate }));
  return router;
};
