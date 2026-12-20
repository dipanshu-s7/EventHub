const crypto = require("crypto");
const mongoose = require("mongoose");
const Event = require("../models/Event");
const { uploadImageBuffer, deleteImage } = require("../config/cloudinary");
const { AppError } = require("../middleware/errorHandler");

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const slugify = (text) => {
  const base = String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
  return base || "event";
};

const generateUniqueEventSlug = async (title, excludeEventId) => {
  const baseSlug = slugify(title);
  let candidate = baseSlug;

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const exists = await Event.exists({
      slug: candidate,
      ...(excludeEventId ? { _id: { $ne: excludeEventId } } : {}),
    });
    if (!exists) return candidate;
    candidate = `${baseSlug}-${crypto.randomBytes(2).toString("hex")}`;
  }

  return `${baseSlug}-${Date.now().toString(36)}`;
};

const formatOrganizerSummary = (organizerDoc) => {
  if (!organizerDoc || typeof organizerDoc !== "object") return null;
  return {
    _id: organizerDoc._id,
    name: organizerDoc.name,
    avatarUrl: organizerDoc.avatarUrl || "",
    orgName: organizerDoc.organizerProfile?.orgName || organizerDoc.name,
    slug: organizerDoc.organizerProfile?.slug || "",
    bio: organizerDoc.organizerProfile?.bio || "",
    logoUrl: organizerDoc.organizerProfile?.logoUrl || "",
  };
};

const listPublicEvents = async ({
  search = "",
  category,
  venueType,
  price,
  dateFrom,
  dateTo,
  sort = "date",
  page = 1,
  limit = 12,
}) => {
  const filter = { status: "published" };

  // Default to upcoming events unless explicit dateFrom is provided
  const startDateFilter = {};
  if (dateFrom) {
    startDateFilter.$gte = new Date(dateFrom);
  } else {
    startDateFilter.$gte = new Date();
  }

  if (dateTo) {
    const endOfDay = new Date(dateTo);
    endOfDay.setHours(23, 59, 59, 999);
    startDateFilter.$lte = endOfDay;
  }
  filter.startDate = startDateFilter;

  if (category) {
    filter.category = category;
  }

  if (venueType) {
    filter.venueType = venueType;
  }

  if (price === "free") {
    filter.minPrice = 0;
  } else if (price === "paid") {
    filter.minPrice = { $gt: 0 };
  }

  if (search) {
    const regex = new RegExp(escapeRegex(search), "i");
    filter.$or = [
      { title: regex },
      { description: regex },
      { "location.city": regex },
      { "location.venueName": regex },
      { tags: regex },
    ];
  }

  const sortMap = {
    date: { startDate: 1 },
    price_asc: { minPrice: 1, startDate: 1 },
    price_desc: { minPrice: -1, startDate: 1 },
  };
  const sortOption = sortMap[sort] || sortMap.date;
  const skip = (page - 1) * limit;

  const [rawEvents, total] = await Promise.all([
    Event.find(filter)
      .select("-meetingLink -bannerPublicId")
      .populate(
        "organizerId",
        "name avatarUrl organizerProfile.orgName organizerProfile.slug organizerProfile.logoUrl"
      )
      .sort(sortOption)
      .skip(skip)
      .limit(limit)
      .lean(),
    Event.countDocuments(filter),
  ]);

  const events = rawEvents.map((ev) => {
    const organizer = formatOrganizerSummary(ev.organizerId);
    const totalAvailableSeats = (ev.ticketTiers || []).reduce(
      (sum, tier) => sum + (tier.availableSeats ?? 0),
      0
    );
    return {
      ...ev,
      organizerId: organizer?._id || ev.organizerId,
      organizer,
      totalAvailableSeats,
    };
  });

  return {
    events,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
};

const getEventBySlugOrId = async (slugOrId, viewerUser = null) => {
  const normalized = String(slugOrId || "").trim();
  const query = {};

  if (mongoose.Types.ObjectId.isValid(normalized)) {
    query.$or = [{ _id: normalized }, { slug: normalized.toLowerCase() }];
  } else {
    query.slug = normalized.toLowerCase();
  }

  const event = await Event.findOne(query)
    .populate(
      "organizerId",
      "name avatarUrl organizerProfile.orgName organizerProfile.slug organizerProfile.logoUrl organizerProfile.bio"
    )
    .lean();

  if (!event) {
    throw new AppError("Event not found.", 404);
  }

  const organizerIdStr = String(event.organizerId?._id || event.organizerId);
  const isOwner = Boolean(viewerUser && String(viewerUser._id) === organizerIdStr);
  const isAdmin = Boolean(viewerUser && viewerUser.role === "admin");

  if (event.status !== "published" && !isOwner && !isAdmin) {
    throw new AppError("Event not found.", 404);
  }

  const organizer = formatOrganizerSummary(event.organizerId);
  const totalAvailableSeats = (event.ticketTiers || []).reduce(
    (sum, tier) => sum + (tier.availableSeats ?? 0),
    0
  );

  const sanitizedEvent = {
    ...event,
    organizerId: organizer?._id || event.organizerId,
    organizer,
    totalAvailableSeats,
  };

  // Never expose online meeting links publicly; only owner/admin sees it here (ticket holders see it in /api/tickets/my)
  if (!isOwner && !isAdmin) {
    delete sanitizedEvent.meetingLink;
  }
  delete sanitizedEvent.bannerPublicId;

  return { event: sanitizedEvent };
};

const listMyEvents = async (organizerId, { status = "all" } = {}) => {
  const filter = { organizerId };
  if (status && status !== "all") {
    filter.status = status;
  }

  const [events, statusCounts] = await Promise.all([
    Event.find(filter).sort({ createdAt: -1 }).lean(),
    Event.aggregate([
      { $match: { organizerId: new mongoose.Types.ObjectId(organizerId) } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
  ]);

  const counts = { all: 0, draft: 0, published: 0, cancelled: 0 };
  for (const row of statusCounts) {
    if (row._id in counts) {
      counts[row._id] = row.count;
      counts.all += row.count;
    }
  }

  const enriched = events.map((ev) => {
    const totalAvailableSeats = (ev.ticketTiers || []).reduce(
      (sum, tier) => sum + (tier.availableSeats ?? 0),
      0
    );
    const totalSold = Math.max(0, (ev.totalCapacity || 0) - totalAvailableSeats);
    return {
      ...ev,
      totalAvailableSeats,
      totalSold,
    };
  });

  return {
    events: enriched,
    counts,
  };
};

const createEvent = async (organizerId, payload, file) => {
  const slug = await generateUniqueEventSlug(payload.title);

  let bannerUrl = "";
  let bannerPublicId = "";
  if (file && file.buffer) {
    const uploaded = await uploadImageBuffer(file.buffer, {
      folder: "eventhub/events/banners",
    });
    bannerUrl = uploaded.url;
    bannerPublicId = uploaded.publicId;
  }

  // Always initialize availableSeats = capacity strictly on the server
  const ticketTiers = payload.ticketTiers.map((tier) => ({
    name: tier.name,
    description: tier.description || "",
    price: Number(tier.price),
    capacity: Number(tier.capacity),
    availableSeats: Number(tier.capacity),
    maxPerOrder: Number(tier.maxPerOrder || 5),
  }));

  const event = await Event.create({
    organizerId,
    title: payload.title,
    slug,
    description: payload.description,
    category: payload.category,
    tags: payload.tags || [],
    bannerUrl,
    bannerPublicId,
    venueType: payload.venueType,
    location:
      payload.venueType === "in_person"
        ? {
            venueName: payload.location?.venueName || "",
            address: payload.location?.address || "",
            city: payload.location?.city || "",
          }
        : {
            venueName: "Online Event",
            address: "",
            city: "Online",
          },
    meetingLink: payload.venueType === "online" ? payload.meetingLink || "" : "",
    startDate: payload.startDate,
    endDate: payload.endDate,
    status: payload.status || "draft",
    ticketTiers,
  });

  return { event };
};

const updateEvent = async (eventId, organizerId, payload, file) => {
  const event = await Event.findById(eventId);
  if (!event) {
    throw new AppError("Event not found.", 404);
  }

  if (String(event.organizerId) !== String(organizerId)) {
    throw new AppError("You do not have permission to edit this event.", 403);
  }

  const nextStart = payload.startDate ? new Date(payload.startDate) : event.startDate;
  const nextEnd = payload.endDate ? new Date(payload.endDate) : event.endDate;
  if (nextEnd <= nextStart) {
    throw new AppError("End date & time must be after start date & time.", 400);
  }

  // Merge ticket tiers while strictly protecting sold seat counts
  if (Array.isArray(payload.ticketTiers)) {
    const existingById = new Map(event.ticketTiers.map((t) => [String(t._id), t]));
    const incomingIds = new Set(
      payload.ticketTiers.filter((t) => t._id).map((t) => String(t._id))
    );

    // Block deletion of any tier that already has tickets sold
    for (const [tierId, oldTier] of existingById.entries()) {
      const sold = oldTier.capacity - oldTier.availableSeats;
      if (!incomingIds.has(tierId) && sold > 0) {
        throw new AppError(
          `Cannot remove tier "${oldTier.name}" because ${sold} ticket(s) have already been sold.`,
          400
        );
      }
    }

    const mergedTiers = payload.ticketTiers.map((incoming) => {
      if (incoming._id && existingById.has(String(incoming._id))) {
        const oldTier = existingById.get(String(incoming._id));
        const sold = Math.max(0, oldTier.capacity - oldTier.availableSeats);
        const newCapacity = Number(incoming.capacity);

        if (newCapacity < sold) {
          throw new AppError(
            `Cannot reduce capacity of "${incoming.name}" below ${sold} already-sold seat(s).`,
            400
          );
        }

        return {
          _id: oldTier._id,
          name: incoming.name,
          description: incoming.description || "",
          price: Number(incoming.price),
          capacity: newCapacity,
          availableSeats: newCapacity - sold,
          maxPerOrder: Number(incoming.maxPerOrder || 5),
        };
      }

      const cap = Number(incoming.capacity);
      return {
        name: incoming.name,
        description: incoming.description || "",
        price: Number(incoming.price),
        capacity: cap,
        availableSeats: cap,
        maxPerOrder: Number(incoming.maxPerOrder || 5),
      };
    });

    event.ticketTiers = mergedTiers;
  }

  if (file && file.buffer) {
    const uploaded = await uploadImageBuffer(file.buffer, {
      folder: "eventhub/events/banners",
    });
    const oldPublicId = event.bannerPublicId;
    event.bannerUrl = uploaded.url;
    event.bannerPublicId = uploaded.publicId;
    if (oldPublicId && oldPublicId !== uploaded.publicId) {
      await deleteImage(oldPublicId);
    }
  }

  if (payload.title !== undefined) event.title = payload.title;
  if (payload.description !== undefined) event.description = payload.description;
  if (payload.category !== undefined) event.category = payload.category;
  if (payload.tags !== undefined) event.tags = payload.tags;
  if (payload.startDate !== undefined) event.startDate = nextStart;
  if (payload.endDate !== undefined) event.endDate = nextEnd;

  if (payload.venueType !== undefined) {
    event.venueType = payload.venueType;
  }

  if (event.venueType === "in_person") {
    if (payload.location !== undefined) {
      event.location = {
        venueName: payload.location.venueName || "",
        address: payload.location.address || "",
        city: payload.location.city || "",
      };
    }
    event.meetingLink = "";
  } else {
    event.location = { venueName: "Online Event", address: "", city: "Online" };
    if (payload.meetingLink !== undefined) {
      event.meetingLink = payload.meetingLink;
    }
  }

  if (payload.status !== undefined) {
    event.status = payload.status;
  }

  await event.save();
  return { event };
};

const updateEventStatus = async (eventId, organizerId, status) => {
  const event = await Event.findById(eventId);
  if (!event) {
    throw new AppError("Event not found.", 404);
  }

  if (String(event.organizerId) !== String(organizerId)) {
    throw new AppError("You do not have permission to change this event's status.", 403);
  }

  event.status = status;
  await event.save();
  return { event };
};

const deleteEvent = async (eventId, organizerId) => {
  const event = await Event.findById(eventId);
  if (!event) {
    throw new AppError("Event not found.", 404);
  }

  if (String(event.organizerId) !== String(organizerId)) {
    throw new AppError("You do not have permission to delete this event.", 403);
  }

  // Guard: disallow delete if confirmed orders exist or any seats have been sold/held
  let confirmedOrders = 0;
  if (mongoose.models.Order) {
    confirmedOrders = await mongoose.models.Order.countDocuments({
      eventId: event._id,
      status: "confirmed",
    });
  }

  const reservedOrSoldSeats = (event.ticketTiers || []).reduce(
    (sum, tier) => sum + Math.max(0, tier.capacity - tier.availableSeats),
    0
  );

  if (confirmedOrders > 0 || reservedOrSoldSeats > 0) {
    throw new AppError(
      "Events with confirmed orders or booked tickets cannot be deleted. Cancel the event instead.",
      409
    );
  }

  const bannerPublicId = event.bannerPublicId;
  await Event.deleteOne({ _id: event._id });
  if (bannerPublicId) {
    await deleteImage(bannerPublicId);
  }

  return { deletedId: event._id };
};

module.exports = {
  listPublicEvents,
  getEventBySlugOrId,
  listMyEvents,
  createEvent,
  updateEvent,
  updateEventStatus,
  deleteEvent,
};
