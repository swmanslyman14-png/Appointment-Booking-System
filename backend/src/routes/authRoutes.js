import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { loginSchema, registerSchema } from '../validators/schemas.js';

export const createAuthRoutes = ({ controller, authenticate, authLimiter }) => {
  const router = Router();
  router.post('/register', authLimiter, validate(registerSchema), controller.register);
  router.post('/login', authLimiter, validate(loginSchema), controller.login);
  router.get('/me', authenticate, controller.profile);
  router.post('/logout', authenticate, controller.logout);
  return router;
};
