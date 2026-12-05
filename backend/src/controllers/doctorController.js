import { asyncHandler } from '../utils/asyncHandler.js';

export const createDoctorController = (doctorPortalService) => ({
  schedule: asyncHandler(async (req, res) => {
    res.json(await doctorPortalService.getSchedule(req.user));
  }),
  patients: asyncHandler(async (req, res) => {
    res.json(await doctorPortalService.listPatients(req.user));
  }),
  followUp: asyncHandler(async (req, res) => {
    res.status(201).json(await doctorPortalService.bookFollowUp(req.user, req.valid.body));
  }),
});
