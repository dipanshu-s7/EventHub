const express = require("express");
const eventController = require("../controllers/event.controller");
const { protect, optionalAuth, requireRole } = require("../middleware/auth");
const { uploadSingleImage } = require("../middleware/upload");
const validate = require("../middleware/validate");
const {
  createEventSchema,
  updateEventSchema,
  updateEventStatusSchema,
  eventIdParamSchema,
  slugOrIdParamSchema,
  listPublicEventsQuerySchema,
  listMyEventsQuerySchema,
} = require("../validators/event.validator");

const router = express.Router();

// Organizer listing mounted BEFORE /:slugOrId so "organizer" is never matched as a slug
router.get(
  "/organizer/my",
  protect,
  requireRole("organizer"),
  validate(listMyEventsQuerySchema),
  eventController.listMyEvents
);

router.get("/", validate(listPublicEventsQuerySchema), eventController.listPublic);

router.get(
  "/:slugOrId",
  optionalAuth,
  validate(slugOrIdParamSchema),
  eventController.getBySlugOrId
);

router.post(
  "/",
  protect,
  requireRole("organizer"),
  uploadSingleImage("banner"),
  validate(createEventSchema),
  eventController.create
);

router.put(
  "/:id",
  protect,
  requireRole("organizer"),
  uploadSingleImage("banner"),
  validate(updateEventSchema),
  eventController.update
);

router.patch(
  "/:id/status",
  protect,
  requireRole("organizer"),
  validate(updateEventStatusSchema),
  eventController.updateStatus
);

router.delete(
  "/:id",
  protect,
  requireRole("organizer"),
  validate(eventIdParamSchema),
  eventController.remove
);

module.exports = router;
