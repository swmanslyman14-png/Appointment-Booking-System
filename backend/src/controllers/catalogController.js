import { asyncHandler } from '../utils/asyncHandler.js';

export const createCatalogController = (catalogService) => ({
  specialties: asyncHandler(async (_req, res) => {
    res.json(await catalogService.listSpecialties());
  }),
  doctors: asyncHandler(async (req, res) => {
    res.json(await catalogService.listDoctors(req.valid.query));
  }),
  slots: asyncHandler(async (req, res) => {
    res.json(await catalogService.listAvailableSlots(req.valid.params.id));
  }),
});
