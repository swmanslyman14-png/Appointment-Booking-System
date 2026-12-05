import { Router } from 'express';
import { ROLES } from '../constants.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../middleware/validate.js';
import { followUpSchema } from '../validators/schemas.js';

export const createDoctorRoutes = ({ controller, authenticate }) => {
  const router = Router();
  router.use(authenticate, requireRole(ROLES.DOCTOR));
  router.get('/schedule', controller.schedule);
  router.get('/patients', controller.patients);
  router.post('/followups', validate(followUpSchema), controller.followUp);
  return router;
};
