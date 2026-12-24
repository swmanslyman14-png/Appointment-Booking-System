import { asyncHandler } from '../utils/asyncHandler.js';

export const createAdminController = ({ doctorService, slotService, bookingService }) => ({
  addDoctor: asyncHandler(async (req, res) => {
    res.status(201).json(await doctorService.addDoctor(req.valid.body));
  }),
  updateDoctor: asyncHandler(async (req, res) => {
    res.json(await doctorService.updateDoctor(req.valid.params.id, req.valid.body));
  }),
  removeDoctor: asyncHandler(async (req, res) => {
    res.json(await doctorService.removeDoctor(req.valid.params.id));
  }),
  doctorSlots: asyncHandler(async (req, res) => {
    res.json(await slotService.listByDoctor(req.valid.params.id));
  }),
  addSlot: asyncHandler(async (req, res) => {
    res.status(201).json(await slotService.create(req.valid.body));
  }),
  generateSlots: asyncHandler(async (req, res) => {
    res.status(201).json(await slotService.generateWeekly(req.valid.body));
  }),
  editSlot: asyncHandler(async (req, res) => {
    res.json(await slotService.update(req.valid.params.id, req.valid.body));
  }),
  removeSlot: asyncHandler(async (req, res) => {
    res.json(await slotService.remove(req.valid.params.id));
  }),
  bookings: asyncHandler(async (_req, res) => {
    res.json(await bookingService.listAll());
  }),
});
