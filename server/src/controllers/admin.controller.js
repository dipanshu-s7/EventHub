const adminService = require("../services/admin.service");

const listOrganizers = async (req, res, next) => {
  try {
    const result = await adminService.listOrganizerApplications(req.query);
    return res.status(200).json({
      success: true,
      data: result.applications,
      counts: result.counts,
      pagination: result.pagination,
      message: "Organizer applications loaded.",
    });
  } catch (err) {
    return next(err);
  }
};

const reviewOrganizer = async (req, res, next) => {
  try {
    const data = await adminService.reviewOrganizerApplication(req.params.userId, req.body);
    const label = req.body.decision === "approved" ? "approved" : "rejected";
    return res.status(200).json({
      success: true,
      data,
      message: `Organizer application ${label} successfully.`,
    });
  } catch (err) {
    return next(err);
  }
};

const listEvents = async (req, res, next) => {
  try {
    const result = await adminService.listAllEvents(req.query);
    return res.status(200).json({
      success: true,
      data: result.events,
      counts: result.counts,
      pagination: result.pagination,
      message: "Platform events loaded.",
    });
  } catch (err) {
    return next(err);
  }
};

const moderateEvent = async (req, res, next) => {
  try {
    const data = await adminService.moderateEvent(req.params.eventId, req.body);
    return res.status(200).json({
      success: true,
      data,
      message: `Event status updated to ${req.body.status}.`,
    });
  } catch (err) {
    return next(err);
  }
};

const listUsers = async (req, res, next) => {
  try {
    const result = await adminService.listUsers(req.query);
    return res.status(200).json({
      success: true,
      data: result.users,
      pagination: result.pagination,
      message: "Platform users loaded.",
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  listOrganizers,
  reviewOrganizer,
  listEvents,
  moderateEvent,
  listUsers,
};
