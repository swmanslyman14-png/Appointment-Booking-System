import { asyncHandler } from '../utils/asyncHandler.js';

export const createAuthController = (authService) => ({
  register: asyncHandler(async (req, res) => {
    res.status(201).json(await authService.register(req.valid.body));
  }),
  login: asyncHandler(async (req, res) => {
    res.json(await authService.login(req.valid.body));
  }),
  profile: asyncHandler(async (req, res) => {
    res.json(await authService.getProfile(req.user));
  }),
  // JWTs are stateless: the client discards the token; the server has nothing to revoke.
  logout: (_req, res) => res.json({ message: 'Signed out' }),
});
