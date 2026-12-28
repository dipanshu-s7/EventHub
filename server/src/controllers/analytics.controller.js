const analyticsService = require("../services/analytics.service");

const getOrganizerOverview = async (req, res, next) => {
  try {
    const data = await analyticsService.getOrganizerOverview(req.user._id, req.query);
    return res.status(200).json({
      success: true,
      data,
      message: "Organizer analytics overview loaded.",
    });
  } catch (err) {
    return next(err);
  }
};

const getOrganizerEventAnalytics = async (req, res, next) => {
  try {
    const data = await analyticsService.getOrganizerEventAnalytics(
      req.params.eventId,
      req.user._id
    );
    return res.status(200).json({
      success: true,
      data,
      message: "Event analytics loaded.",
    });
  } catch (err) {
    return next(err);
  }
};

const getAdminOverview = async (req, res, next) => {
  try {
    const data = await analyticsService.getAdminOverview(req.query);
    return res.status(200).json({
      success: true,
      data,
      message: "Platform analytics overview loaded.",
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getOrganizerOverview,
  getOrganizerEventAnalytics,
  getAdminOverview,
};
