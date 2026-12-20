const express = require("express");
const adminController = require("../controllers/admin.controller");
const { protect, requireRole } = require("../middleware/auth");
const validate = require("../middleware/validate");
const {
  listOrganizersQuerySchema,
  reviewOrganizerSchema,
  listEventsQuerySchema,
  moderateEventSchema,
  listUsersQuerySchema,
} = require("../validators/admin.validator");

const router = express.Router();

router.use(protect, requireRole("admin"));

router.get("/organizers", validate(listOrganizersQuerySchema), adminController.listOrganizers);
router.patch(
  "/organizers/:userId/review",
  validate(reviewOrganizerSchema),
  adminController.reviewOrganizer
);

router.get("/events", validate(listEventsQuerySchema), adminController.listEvents);
router.patch(
  "/events/:eventId/moderate",
  validate(moderateEventSchema),
  adminController.moderateEvent
);

router.get("/users", validate(listUsersQuerySchema), adminController.listUsers);

module.exports = router;
