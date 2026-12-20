const eventService = require("../services/event.service");

const listPublic = async (req, res, next) => {
  try {
    const result = await eventService.listPublicEvents(req.query);
    return res.status(200).json({
      success: true,
      data: result.events,
      pagination: result.pagination,
      message: "Published events loaded.",
    });
  } catch (err) {
    return next(err);
  }
};

const getBySlugOrId = async (req, res, next) => {
  try {
    const data = await eventService.getEventBySlugOrId(req.params.slugOrId, req.user || null);
    return res.status(200).json({
      success: true,
      data,
      message: "Event details loaded.",
    });
  } catch (err) {
    return next(err);
  }
};

const listMyEvents = async (req, res, next) => {
  try {
    const result = await eventService.listMyEvents(req.user._id, req.query);
    return res.status(200).json({
      success: true,
      data: result.events,
      counts: result.counts,
      message: "Organizer events loaded.",
    });
  } catch (err) {
    return next(err);
  }
};

const create = async (req, res, next) => {
  try {
    const data = await eventService.createEvent(req.user._id, req.body, req.file);
    return res.status(201).json({
      success: true,
      data,
      message:
        data.event.status === "published"
          ? "Event created and published!"
          : "Event saved as draft.",
    });
  } catch (err) {
    return next(err);
  }
};

const update = async (req, res, next) => {
  try {
    const data = await eventService.updateEvent(req.params.id, req.user._id, req.body, req.file);
    return res.status(200).json({
      success: true,
      data,
      message: "Event updated successfully.",
    });
  } catch (err) {
    return next(err);
  }
};

const updateStatus = async (req, res, next) => {
  try {
    const data = await eventService.updateEventStatus(
      req.params.id,
      req.user._id,
      req.body.status
    );
    return res.status(200).json({
      success: true,
      data,
      message: `Event marked as ${req.body.status}.`,
    });
  } catch (err) {
    return next(err);
  }
};

const remove = async (req, res, next) => {
  try {
    const data = await eventService.deleteEvent(req.params.id, req.user._id);
    return res.status(200).json({
      success: true,
      data,
      message: "Event deleted successfully.",
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  listPublic,
  getBySlugOrId,
  listMyEvents,
  create,
  update,
  updateStatus,
  remove,
};
