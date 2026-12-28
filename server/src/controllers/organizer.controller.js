const organizerService = require("../services/organizer.service");

const apply = async (req, res, next) => {
  try {
    const data = await organizerService.applyForOrganizer(req.user._id, req.body, req.file);
    return res.status(201).json({
      success: true,
      data,
      message: "Organizer application submitted! Our team will review it shortly.",
    });
  } catch (err) {
    return next(err);
  }
};

const updateProfile = async (req, res, next) => {
  try {
    const data = await organizerService.updateProfile(req.user._id, req.body, req.file);
    return res.status(200).json({
      success: true,
      data,
      message: "Organizer profile updated successfully.",
    });
  } catch (err) {
    return next(err);
  }
};

const getPublicProfile = async (req, res, next) => {
  try {
    const viewerUserId = req.user ? req.user._id : null;
    const data = await organizerService.getPublicProfile(req.params.slugOrId, viewerUserId);
    return res.status(200).json({
      success: true,
      data,
      message: "Organizer profile loaded.",
    });
  } catch (err) {
    return next(err);
  }
};

const toggleFollow = async (req, res, next) => {
  try {
    const data = await organizerService.toggleFollow(req.user._id, req.params.id);
    return res.status(200).json({
      success: true,
      data,
      message: data.isFollowing ? "Following organizer." : "Unfollowed organizer.",
    });
  } catch (err) {
    return next(err);
  }
};

const getMyFollowing = async (req, res, next) => {
  try {
    const data = await organizerService.getMyFollowing(req.user._id);
    return res.status(200).json({
      success: true,
      data,
      message: "Followed organizers loaded.",
    });
  } catch (err) {
    return next(err);
  }
};

const listPublic = async (req, res, next) => {
  try {
    const viewerUserId = req.user ? req.user._id : null;
    const result = await organizerService.listPublicOrganizers(req.query, viewerUserId);
    return res.status(200).json({
      success: true,
      data: result.organizers,
      pagination: result.pagination,
      message: "Approved organizers loaded.",
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  apply,
  updateProfile,
  getPublicProfile,
  toggleFollow,
  getMyFollowing,
  listPublic,
};
