const express = require("express");
const ticketController = require("../controllers/ticket.controller");
const { protect, requireRole } = require("../middleware/auth");
const validate = require("../middleware/validate");
const {
  myTicketsQuerySchema,
  ticketIdParamSchema,
  eventAttendeesSchema,
  checkInSchema,
} = require("../validators/ticket.validator");

const router = express.Router();

router.get("/my", protect, validate(myTicketsQuerySchema), ticketController.getMyTickets);

router.get(
  "/event/:eventId/attendees",
  protect,
  requireRole("organizer"),
  validate(eventAttendeesSchema),
  ticketController.getEventAttendees
);

router.post(
  "/check-in",
  protect,
  requireRole("organizer"),
  validate(checkInSchema),
  ticketController.checkIn
);

// Mounted last so static paths (/my, /check-in, /event/...) are matched first
router.get("/:id", protect, validate(ticketIdParamSchema), ticketController.getTicketById);

module.exports = router;
