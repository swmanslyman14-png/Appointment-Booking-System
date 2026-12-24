import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { loginSchema, registerSchema } from '../validators/schemas.js';

export const createAuthRoutes = ({ controller, authenticate, authLimiter }) => {
  const router = Router();
  router.post('/register', authLimiter, validate(registerSchema), controller.register);
  router.post('/login', authLimiter, validate(loginSchema), controller.login);
  router.post('/recover', authLimiter, validate(registerSchema.pick({ email: true })), controller.recover);
  router.post('/refresh', authLimiter, validate(z.object({ refresh_token: z.string().min(1).max(4096) })), controller.refresh);
  router.put('/password', authLimiter, authenticate, validate(registerSchema.pick({ password: true })), controller.password);
  router.get('/me', authenticate, controller.profile);
  router.post('/logout', authenticate, controller.logout);
  return router;
};
