const ticketService = require("../services/ticket.service");

const getMyTickets = async (req, res, next) => {
  try {
    const result = await ticketService.getMyTickets(req.user._id, req.query);
    return res.status(200).json({
      success: true,
      data: result.tickets,
      counts: result.counts,
      message: "Tickets loaded.",
    });
  } catch (err) {
    return next(err);
  }
};

const getTicketById = async (req, res, next) => {
  try {
    const data = await ticketService.getTicketById(req.params.id, req.user._id);
    return res.status(200).json({
      success: true,
      data,
      message: "Ticket loaded.",
    });
  } catch (err) {
    return next(err);
  }
};

const getEventAttendees = async (req, res, next) => {
  try {
    const data = await ticketService.getEventAttendees(
      req.params.eventId,
      req.user._id,
      req.query
    );
    return res.status(200).json({
      success: true,
      data,
      message: "Event attendees loaded.",
    });
  } catch (err) {
    return next(err);
  }
};

const checkIn = async (req, res, next) => {
  try {
    const data = await ticketService.checkInTicket(req.user._id, req.body);
    return res.status(200).json({
      success: true,
      data,
      message: `Checked in ${data.attendee.name} (${data.attendee.tierName})!`,
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getMyTickets,
  getTicketById,
  getEventAttendees,
  checkIn,
};
