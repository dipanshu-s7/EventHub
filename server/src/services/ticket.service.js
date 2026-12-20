const crypto = require("crypto");
const mongoose = require("mongoose");
const QRCode = require("qrcode");
const env = require("../config/env");
const Event = require("../models/Event");
const Ticket = require("../models/Ticket");
const User = require("../models/User");
const { AppError } = require("../middleware/errorHandler");

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getTicketSigningSecret = () => env.TICKET_SIGNING_SECRET || env.JWT_SECRET;

const generateTicketCode = () => `EH-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

const signQrToken = ({ ticketId, eventId, ticketCode }) => {
  const payload = Buffer.from(
    JSON.stringify({
      tid: String(ticketId),
      eid: String(eventId),
      code: ticketCode,
    })
  ).toString("base64url");

  const sig = crypto
    .createHmac("sha256", getTicketSigningSecret())
    .update(payload)
    .digest("base64url");

  return `${payload}.${sig}`;
};

const verifyQrToken = (qrToken) => {
  if (typeof qrToken !== "string" || !qrToken.includes(".")) {
    throw new AppError("Invalid QR ticket format.", 400);
  }

  const parts = qrToken.trim().split(".");
  if (parts.length !== 2) {
    throw new AppError("Invalid QR ticket format.", 400);
  }

  const [payload, providedSig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getTicketSigningSecret())
    .update(payload)
    .digest("base64url");

  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");

  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    throw new AppError("Invalid or tampered QR ticket signature.", 400);
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!decoded?.tid || !decoded?.eid || !decoded?.code) {
      throw new Error("Incomplete payload");
    }
    return decoded;
  } catch {
    throw new AppError("Corrupted QR ticket payload.", 400);
  }
};

/**
 * Generates PNG QR buffers ready for inline CID attachment in Nodemailer emails.
 */
const generateQrAttachments = async (tickets = []) => {
  const attachments = [];
  for (const ticket of tickets) {
    try {
      const buffer = await QRCode.toBuffer(ticket.qrToken, {
        type: "png",
        width: 260,
        margin: 2,
        errorCorrectionLevel: "H",
        color: {
          dark: "#0f172a",
          light: "#ffffff",
        },
      });
      const cid = `qr-${ticket.ticketCode.toLowerCase()}@eventhub`;
      attachments.push({
        ticketCode: ticket.ticketCode,
        cid,
        filename: `${ticket.ticketCode}.png`,
        content: buffer,
        contentType: "image/png",
      });
    } catch (err) {
      console.error("[TicketQR] Failed generating QR buffer for", ticket.ticketCode, err.message);
    }
  }
  return attachments;
};

/**
 * Idempotently creates `order.quantity` Ticket documents for a confirmed order.
 */
const issueTicketsForOrder = async (order, attendeeUser = null) => {
  const existing = await Ticket.find({ orderId: order._id }).sort({ createdAt: 1 });
  if (existing.length >= order.quantity) {
    return existing;
  }

  const user =
    attendeeUser ||
    (await User.findById(order.userId).select("name email").lean()) || {
      name: "Attendee",
      email: "",
    };

  const remainingToCreate = order.quantity - existing.length;
  const createdTickets = [];

  for (let i = 0; i < remainingToCreate; i += 1) {
    let savedTicket = null;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const ticketId = new mongoose.Types.ObjectId();
      const ticketCode = generateTicketCode();
      const qrToken = signQrToken({
        ticketId,
        eventId: order.eventId,
        ticketCode,
      });

      try {
        savedTicket = await Ticket.create({
          _id: ticketId,
          orderId: order._id,
          eventId: order.eventId,
          tierId: order.tierId,
          tierName: order.tierName,
          userId: order.userId,
          attendeeName: user.name,
          attendeeEmail: user.email,
          ticketCode,
          qrToken,
          status: "valid",
        });
        break;
      } catch (err) {
        if (err.code !== 11000) throw err;
      }
    }
    if (savedTicket) {
      createdTickets.push(savedTicket);
    }
  }

  return [...existing, ...createdTickets];
};

const formatTicketWithEvent = (doc) => {
  const ev = doc.eventId && typeof doc.eventId === "object" ? doc.eventId : null;
  const order = doc.orderId && typeof doc.orderId === "object" ? doc.orderId : null;

  return {
    _id: doc._id,
    orderId: order?._id || doc.orderId,
    eventId: ev?._id || doc.eventId,
    tierId: doc.tierId,
    tierName: doc.tierName,
    userId: doc.userId,
    attendeeName: doc.attendeeName,
    attendeeEmail: doc.attendeeEmail,
    ticketCode: doc.ticketCode,
    qrToken: doc.qrToken,
    status: doc.status,
    checkedInAt: doc.checkedInAt || null,
    createdAt: doc.createdAt,
    event: ev
      ? {
          _id: ev._id,
          title: ev.title,
          slug: ev.slug,
          bannerUrl: ev.bannerUrl || "",
          category: ev.category,
          venueType: ev.venueType,
          location: ev.location,
          // Unlocked for confirmed ticket holders
          meetingLink: ev.venueType === "online" ? ev.meetingLink || "" : "",
          startDate: ev.startDate,
          endDate: ev.endDate,
          status: ev.status,
          organizer:
            ev.organizerId && typeof ev.organizerId === "object"
              ? {
                  _id: ev.organizerId._id,
                  orgName: ev.organizerId.organizerProfile?.orgName || ev.organizerId.name,
                  slug: ev.organizerId.organizerProfile?.slug || "",
                }
              : null,
        }
      : null,
    order: order
      ? {
          _id: order._id,
          unitPrice: order.unitPrice,
          totalAmount: order.totalAmount,
          paymentProvider: order.paymentProvider,
          paidAt: order.paidAt,
        }
      : null,
  };
};

const getMyTickets = async (userId, { upcoming } = {}) => {
  const rawTickets = await Ticket.find({ userId })
    .populate({
      path: "eventId",
      select:
        "title slug bannerUrl category venueType location meetingLink startDate endDate status organizerId",
      populate: {
        path: "organizerId",
        select: "name organizerProfile.orgName organizerProfile.slug",
      },
    })
    .populate("orderId", "unitPrice totalAmount paymentProvider paidAt")
    .sort({ createdAt: -1 })
    .lean();

  const now = new Date();
  const formatted = rawTickets.map(formatTicketWithEvent);

  let upcomingCount = 0;
  let pastCount = 0;

  for (const t of formatted) {
    const refDate = t.event?.endDate || t.event?.startDate;
    if (!refDate || new Date(refDate) >= now) {
      upcomingCount += 1;
    } else {
      pastCount += 1;
    }
  }

  let tickets = formatted;
  if (upcoming === "true") {
    tickets = formatted
      .filter((t) => {
        const refDate = t.event?.endDate || t.event?.startDate;
        return !refDate || new Date(refDate) >= now;
      })
      .sort((a, b) => new Date(a.event?.startDate || 0) - new Date(b.event?.startDate || 0));
  } else if (upcoming === "false") {
    tickets = formatted
      .filter((t) => {
        const refDate = t.event?.endDate || t.event?.startDate;
        return Boolean(refDate) && new Date(refDate) < now;
      })
      .sort((a, b) => new Date(b.event?.startDate || 0) - new Date(a.event?.startDate || 0));
  }

  return {
    tickets,
    counts: {
      all: formatted.length,
      upcoming: upcomingCount,
      past: pastCount,
    },
  };
};

const getTicketById = async (ticketId, userId) => {
  const doc = await Ticket.findById(ticketId)
    .populate({
      path: "eventId",
      select:
        "title slug bannerUrl category venueType location meetingLink startDate endDate status organizerId",
      populate: {
        path: "organizerId",
        select: "name organizerProfile.orgName organizerProfile.slug",
      },
    })
    .populate("orderId", "unitPrice totalAmount paymentProvider paidAt")
    .lean();

  if (!doc) {
    throw new AppError("Ticket not found.", 404);
  }

  if (String(doc.userId) !== String(userId)) {
    throw new AppError("You do not have permission to view this ticket.", 403);
  }

  return { ticket: formatTicketWithEvent(doc) };
};

const getEventAttendees = async (
  eventId,
  organizerId,
  { search = "", status = "all", tierId } = {}
) => {
  const event = await Event.findById(eventId)
    .select("organizerId title slug startDate endDate status ticketTiers totalCapacity")
    .lean();

  if (!event) {
    throw new AppError("Event not found.", 404);
  }

  if (String(event.organizerId) !== String(organizerId)) {
    throw new AppError("You do not have permission to view attendees for this event.", 403);
  }

  const filter = { eventId: event._id };
  if (status && status !== "all") {
    filter.status = status;
  }
  if (tierId) {
    filter.tierId = new mongoose.Types.ObjectId(tierId);
  }
  if (search) {
    const regex = new RegExp(escapeRegex(search), "i");
    filter.$or = [
      { attendeeName: regex },
      { attendeeEmail: regex },
      { ticketCode: regex },
      { tierName: regex },
    ];
  }

  const [attendees, statsAgg] = await Promise.all([
    Ticket.find(filter)
      .select(
        "orderId tierId tierName attendeeName attendeeEmail ticketCode status checkedInAt createdAt"
      )
      .sort({ checkedInAt: -1, createdAt: -1 })
      .lean(),
    Ticket.aggregate([
      { $match: { eventId: event._id } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
  ]);

  const summary = {
    total: 0,
    valid: 0,
    checkedIn: 0,
    cancelled: 0,
    checkInRate: 0,
  };

  for (const row of statsAgg) {
    if (row._id === "valid") summary.valid = row.count;
    if (row._id === "checked_in") summary.checkedIn = row.count;
    if (row._id === "cancelled") summary.cancelled = row.count;
    summary.total += row.count;
  }

  const activeTotal = summary.valid + summary.checkedIn;
  summary.checkInRate = activeTotal > 0 ? Math.round((summary.checkedIn / activeTotal) * 100) : 0;

  return {
    event,
    summary,
    attendees,
  };
};

const checkInTicket = async (organizerId, { eventId, ticketCode = "", qrToken = "" }) => {
  const event = await Event.findById(eventId).select("organizerId title status");
  if (!event) {
    throw new AppError("Event not found.", 404);
  }

  if (String(event.organizerId) !== String(organizerId)) {
    throw new AppError("Only this event's organizer can check in attendees.", 403);
  }

  let ticket = null;

  if (qrToken) {
    const decoded = verifyQrToken(qrToken);
    if (String(decoded.eid) !== String(event._id)) {
      throw new AppError("This QR pass belongs to a different event.", 400);
    }

    ticket = await Ticket.findOne({ _id: decoded.tid, eventId: event._id });
    if (!ticket) {
      throw new AppError("Ticket not found for this event.", 404);
    }
  } else {
    const normalizedCode = ticketCode.trim().toUpperCase();
    ticket = await Ticket.findOne({ ticketCode: normalizedCode, eventId: event._id });

    if (!ticket) {
      const otherEventTicket = await Ticket.exists({ ticketCode: normalizedCode });
      if (otherEventTicket) {
        throw new AppError("This ticket code belongs to a different event.", 400);
      }
      throw new AppError(`Ticket "${normalizedCode}" was not found for this event.`, 404);
    }
  }

  if (ticket.status === "cancelled") {
    throw new AppError("This ticket has been cancelled and cannot be checked in.", 400);
  }

  // Atomic check-in transition: guarantees two simultaneous scans can NEVER both succeed
  const checkedInTicket = await Ticket.findOneAndUpdate(
    { _id: ticket._id, eventId: event._id, status: "valid" },
    {
      $set: {
        status: "checked_in",
        checkedInAt: new Date(),
        checkedInBy: organizerId,
      },
    },
    { new: true }
  );

  if (!checkedInTicket) {
    const fresh = await Ticket.findById(ticket._id).lean();
    if (fresh?.status === "checked_in") {
      const formattedTime = fresh.checkedInAt
        ? new Date(fresh.checkedInAt).toLocaleString("en-IN", {
            dateStyle: "medium",
            timeStyle: "short",
          })
        : "earlier";
      throw new AppError(
        `Ticket ${fresh.ticketCode} (${fresh.attendeeName}) was already checked in at ${formattedTime}.`,
        409,
        [
          {
            field: "checkedInAt",
            message: fresh.checkedInAt ? new Date(fresh.checkedInAt).toISOString() : "",
          },
        ]
      );
    }
    throw new AppError("Ticket is not eligible for check-in.", 409);
  }

  return {
    ticket: checkedInTicket,
    attendee: {
      name: checkedInTicket.attendeeName,
      email: checkedInTicket.attendeeEmail,
      tierName: checkedInTicket.tierName,
      ticketCode: checkedInTicket.ticketCode,
      checkedInAt: checkedInTicket.checkedInAt,
    },
  };
};

module.exports = {
  generateTicketCode,
  signQrToken,
  verifyQrToken,
  generateQrAttachments,
  issueTicketsForOrder,
  getMyTickets,
  getTicketById,
  getEventAttendees,
  checkInTicket,
};
