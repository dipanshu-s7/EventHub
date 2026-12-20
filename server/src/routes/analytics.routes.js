const express = require("express");
const analyticsController = require("../controllers/analytics.controller");
const { protect, requireRole } = require("../middleware/auth");
const validate = require("../middleware/validate");
const {
  overviewQuerySchema,
  eventAnalyticsParamSchema,
} = require("../validators/analytics.validator");

const router = express.Router();

router.get(
  "/organizer/overview",
  protect,
  requireRole("organizer"),
  validate(overviewQuerySchema),
  analyticsController.getOrganizerOverview
);

router.get(
  "/organizer/events/:eventId",
  protect,
  requireRole("organizer"),
  validate(eventAnalyticsParamSchema),
  analyticsController.getOrganizerEventAnalytics
);

router.get(
  "/admin/overview",
  protect,
  requireRole("admin"),
  validate(overviewQuerySchema),
  analyticsController.getAdminOverview
);

module.exports = router;
