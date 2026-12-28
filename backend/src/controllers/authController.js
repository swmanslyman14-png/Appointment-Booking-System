import { ERROR_CODES } from '../constants.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createAuthController = (service, auth, env) => ({
  register: asyncHandler(async (req, res) => res.status(201).json(await service.register(req.valid.body))),
  login: asyncHandler(async (req, res) => res.json(await service.login(req.valid.body))),
  profile: asyncHandler(async (req, res) => res.json(await service.getProfile(req.user))),
  logout: asyncHandler(async (req, res) => {
    await auth.logout(req.accessToken);
    res.json({ message: 'Signed out' });
  }),
  recover: asyncHandler(async (req, res) => {
    try {
      await auth.recover(req.valid.body.email, env.PASSWORD_REDIRECT_URL);
    } catch (error) {
      if (error.code !== ERROR_CODES.INVALID_LOGIN) throw error;
    }
    res.json({ message: 'If the account exists, a recovery email has been sent' });
  }),
  refresh: asyncHandler(async (req, res) => res.json(await service.refresh(req.valid.body.refresh_token))),
  password: asyncHandler(async (req, res) => {
    await auth.updatePassword(req.accessToken, req.valid.body.password);
    res.json({ message: 'Password updated' });
  }),
});
