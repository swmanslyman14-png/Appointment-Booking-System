import { Router } from 'express';
import { ROLES } from '../constants.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../middleware/validate.js';
import { doctorsQuerySchema, idParamSchema } from '../validators/schemas.js';

export const createCatalogRoutes = ({ controller, authenticate }) => {
  const router = Router();
  router.get('/specialties', authenticate, controller.specialties);
  router.get('/doctors', authenticate, validate(doctorsQuerySchema, 'query'), controller.doctors);
  router.get(
    '/doctors/:id/slots',
    authenticate,
    requireRole(ROLES.PATIENT),
    validate(idParamSchema, 'params'),
    controller.slots
  );
  return router;
};
