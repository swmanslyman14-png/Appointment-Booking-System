import { asyncHandler } from '../utils/asyncHandler.js';

export const createBookingController = (bookingService) => ({
  book: asyncHandler(async (req, res) => {
    res.status(201).json(await bookingService.book(req.user, req.valid.body.slot_id));
  }),
  mine: asyncHandler(async (req, res) => {
    res.json(await bookingService.listMine(req.user));
  }),
  cancel: asyncHandler(async (req, res) => {
    res.json(await bookingService.cancel(req.user, req.valid.params.id));
  }),
});
