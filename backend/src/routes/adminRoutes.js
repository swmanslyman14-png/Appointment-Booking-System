import { Router } from 'express';
import { ROLES } from '../constants.js';
import { requireRole } from '../middleware/requireRole.js';
import { validate } from '../middleware/validate.js';
import {
  addDoctorSchema,
  createSlotSchema,
  generateSlotsSchema,
  idParamSchema,
  updateDoctorSchema,
  updateSlotSchema,
} from '../validators/schemas.js';

export const createAdminRoutes = ({ controller, authenticate }) => {
  const router = Router();
  const idParam = validate(idParamSchema, 'params');
  router.use(authenticate, requireRole(ROLES.ADMIN));
  router.post('/doctors', validate(addDoctorSchema), controller.addDoctor);
  router.put('/doctors/:id', idParam, validate(updateDoctorSchema), controller.updateDoctor);
  router.delete('/doctors/:id', idParam, controller.removeDoctor);
  router.get('/doctors/:id/slots', idParam, controller.doctorSlots);
  router.post('/slots', validate(createSlotSchema), controller.addSlot);
  router.post('/slots/generate', validate(generateSlotsSchema), controller.generateSlots);
  router.put('/slots/:id', idParam, validate(updateSlotSchema), controller.editSlot);
  router.delete('/slots/:id', idParam, controller.removeSlot);
  router.get('/bookings', controller.bookings);
  return router;
};
