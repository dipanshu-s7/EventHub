const User = require("../models/User");
const Event = require("../models/Event");
const emailService = require("./email.service");
const { generateUniqueSlug } = require("./organizer.service");
const { DEMO_ORGANIZER_EMAIL } = require("../config/demoAccounts");
const { AppError } = require("../middleware/errorHandler");

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const listOrganizerApplications = async ({
  status = "pending",
  search = "",
  page = 1,
  limit = 20,
}) => {
  const filter = {};

  if (status === "all") {
    filter.organizerStatus = { $in: ["pending", "approved", "rejected"] };
  } else {
    filter.organizerStatus = status;
  }

  if (search) {
    const regex = new RegExp(escapeRegex(search), "i");
    filter.$or = [
      { name: regex },
      { email: regex },
      { "organizerProfile.orgName": regex },
      { "organizerProfile.slug": regex },
    ];
  }

  const skip = (page - 1) * limit;

  const [applications, total, statusCounts] = await Promise.all([
    User.find(filter)
      .select("name email avatarUrl role isVerified organizerStatus organizerProfile createdAt")
      .sort({ "organizerProfile.appliedAt": -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
    User.aggregate([
      { $match: { organizerStatus: { $in: ["pending", "approved", "rejected"] } } },
      { $group: { _id: "$organizerStatus", count: { $sum: 1 } } },
    ]),
  ]);

  const counts = { pending: 0, approved: 0, rejected: 0 };
  for (const row of statusCounts) {
    if (row._id in counts) {
      counts[row._id] = row.count;
    }
  }

  return {
    applications,
    counts,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
};

const reviewOrganizerApplication = async (userId, { decision, rejectionReason = "" }) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError("Applicant user not found.", 404);
  }

  if (user.role === "admin") {
    throw new AppError("Admin accounts cannot be reviewed as organizers.", 400);
  }

  if (user.organizerStatus === "none") {
    throw new AppError("This user has not submitted an organizer application.", 400);
  }

  if (user.email === DEMO_ORGANIZER_EMAIL && decision === "rejected") {
    throw new AppError("The demo organizer account cannot be revoked.", 403);
  }

  const orgName = user.organizerProfile?.orgName || user.name;

  if (decision === "approved") {
    user.role = "organizer";
    user.organizerStatus = "approved";
    user.organizerProfile = user.organizerProfile || {};
    if (!user.organizerProfile.slug) {
      user.organizerProfile.slug = await generateUniqueSlug(orgName, user._id);
    }
    user.organizerProfile.reviewedAt = new Date();
    user.organizerProfile.rejectionReason = "";
  } else {
    if (user.role === "organizer") {
      user.role = "user";
    }
    user.organizerStatus = "rejected";
    user.organizerProfile = user.organizerProfile || {};
    user.organizerProfile.reviewedAt = new Date();
    user.organizerProfile.rejectionReason = rejectionReason || "";
  }

  await user.save();

  // Send notification email cleanly without rolling back the persisted review decision
  try {
    if (decision === "approved") {
      await emailService.sendOrganizerApprovedEmail({
        to: user.email,
        name: user.name,
        orgName,
      });
    } else {
      await emailService.sendOrganizerRejectedEmail({
        to: user.email,
        name: user.name,
        orgName,
        rejectionReason: user.organizerProfile.rejectionReason,
      });
    }
  } catch (emailErr) {
    console.error("[AdminReview] Failed to send organizer status email:", emailErr.message);
  }

  return {
    user: user.toSafeObject(),
  };
};

const listAllEvents = async ({ status = "all", search = "", page = 1, limit = 20 }) => {
  const filter = {};
  if (status && status !== "all") {
    filter.status = status;
  }

  if (search) {
    const regex = new RegExp(escapeRegex(search), "i");
    const matchingOrganizers = await User.find({
      $or: [{ name: regex }, { email: regex }, { "organizerProfile.orgName": regex }],
    })
      .select("_id")
      .lean();
    const orgIds = matchingOrganizers.map((u) => u._id);

    filter.$or = [
      { title: regex },
      { "location.city": regex },
      { category: regex },
      ...(orgIds.length > 0 ? [{ organizerId: { $in: orgIds } }] : []),
    ];
  }

  const skip = (page - 1) * limit;

  const [rawEvents, total, statusCounts] = await Promise.all([
    Event.find(filter)
      .populate(
        "organizerId",
        "name email organizerProfile.orgName organizerProfile.slug organizerProfile.logoUrl"
      )
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Event.countDocuments(filter),
    Event.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
  ]);

  const counts = { all: 0, draft: 0, published: 0, cancelled: 0 };
  for (const row of statusCounts) {
    if (row._id in counts) {
      counts[row._id] = row.count;
      counts.all += row.count;
    }
  }

  const events = rawEvents.map((ev) => {
    const totalAvailableSeats = (ev.ticketTiers || []).reduce(
      (sum, tier) => sum + (tier.availableSeats ?? 0),
      0
    );
    const totalSold = Math.max(0, (ev.totalCapacity || 0) - totalAvailableSeats);
    return {
      ...ev,
      organizer: ev.organizerId
        ? {
            _id: ev.organizerId._id,
            name: ev.organizerId.name,
            email: ev.organizerId.email,
            orgName: ev.organizerId.organizerProfile?.orgName || ev.organizerId.name,
            slug: ev.organizerId.organizerProfile?.slug || "",
            logoUrl: ev.organizerId.organizerProfile?.logoUrl || "",
          }
        : null,
      organizerId: ev.organizerId?._id || ev.organizerId,
      totalAvailableSeats,
      totalSold,
    };
  });

  return {
    events,
    counts,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
};

const moderateEvent = async (eventId, { status, reason = "" }) => {
  const event = await Event.findById(eventId).populate("organizerId", "name email");
  if (!event) {
    throw new AppError("Event not found.", 404);
  }

  event.status = status;
  await event.save();

  if (event.organizerId?.email) {
    try {
      await emailService.sendEventModeratedEmail({
        to: event.organizerId.email,
        name: event.organizerId.name,
        eventTitle: event.title,
        status,
        reason,
      });
    } catch (emailErr) {
      console.error("[AdminModeration] Failed to send moderation email:", emailErr.message);
    }
  }

  return { event };
};

const listUsers = async ({ role = "all", search = "", page = 1, limit = 20 }) => {
  const filter = {};
  if (role && role !== "all") {
    filter.role = role;
  }
  if (search) {
    const regex = new RegExp(escapeRegex(search), "i");
    filter.$or = [
      { name: regex },
      { email: regex },
      { "organizerProfile.orgName": regex },
    ];
  }

  const skip = (page - 1) * limit;
  const [users, total] = await Promise.all([
    User.find(filter)
      .select("name email role isVerified organizerStatus organizerProfile.orgName createdAt")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  return {
    users,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
};

module.exports = {
  listOrganizerApplications,
  reviewOrganizerApplication,
  listAllEvents,
  moderateEvent,
  listUsers,
};
