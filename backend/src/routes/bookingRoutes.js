import { Router } from 'express';
import { ROLES } from '../constants.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../middleware/validate.js';
import { createBookingSchema, idParamSchema } from '../validators/schemas.js';

export const createBookingRoutes = ({ controller, authenticate }) => {
  const router = Router();
  router.use(authenticate, requireRole(ROLES.PATIENT));
  router.post('/', validate(createBookingSchema), controller.book);
  router.get('/my', controller.mine);
  router.patch('/:id/cancel', validate(idParamSchema, 'params'), controller.cancel);
  return router;
};
