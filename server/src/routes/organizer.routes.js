const express = require("express");
const organizerController = require("../controllers/organizer.controller");
const { protect, optionalAuth, requireRole } = require("../middleware/auth");
const { uploadSingleImage } = require("../middleware/upload");
const validate = require("../middleware/validate");
const {
  applyOrganizerSchema,
  updateOrganizerProfileSchema,
  followOrganizerParamSchema,
  slugOrIdParamSchema,
  listPublicOrganizersQuerySchema,
} = require("../validators/organizer.validator");

const router = express.Router();

router.get(
  "/",
  optionalAuth,
  validate(listPublicOrganizersQuerySchema),
  organizerController.listPublic
);

router.post(
  "/apply",
  protect,
  requireRole("user"),
  uploadSingleImage("logo"),
  validate(applyOrganizerSchema),
  organizerController.apply
);

router.put(
  "/profile",
  protect,
  requireRole("organizer"),
  uploadSingleImage("logo"),
  validate(updateOrganizerProfileSchema),
  organizerController.updateProfile
);

// Mounted before /:slugOrId so "/me/following" is never matched as a slug
router.get("/me/following", protect, organizerController.getMyFollowing);

router.post(
  "/:id/follow",
  protect,
  validate(followOrganizerParamSchema),
  organizerController.toggleFollow
);

router.get(
  "/:slugOrId",
  optionalAuth,
  validate(slugOrIdParamSchema),
  organizerController.getPublicProfile
);

module.exports = router;
