const crypto = require("crypto");
const mongoose = require("mongoose");
const User = require("../models/User");
const Event = require("../models/Event");
const Follow = require("../models/Follow");
const { uploadImageBuffer } = require("../config/cloudinary");
const { AppError } = require("../middleware/errorHandler");

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const slugify = (text) => {
  const base = String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return base || "organizer";
};

const generateUniqueSlug = async (orgName, excludeUserId) => {
  const baseSlug = slugify(orgName);
  let candidate = baseSlug;

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const existing = await User.exists({
      "organizerProfile.slug": candidate,
      ...(excludeUserId ? { _id: { $ne: excludeUserId } } : {}),
    });

    if (!existing) {
      return candidate;
    }

    const suffix = crypto.randomBytes(2).toString("hex");
    candidate = `${baseSlug}-${suffix}`;
  }

  return `${baseSlug}-${Date.now().toString(36)}`;
};

const applyForOrganizer = async (userId, payload, file) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError("Account not found.", 404);
  }

  if (user.role !== "user") {
    throw new AppError("Only attendee accounts can apply to become an organizer.", 400);
  }

  if (user.organizerStatus === "pending") {
    throw new AppError("You already have an organizer application pending review.", 409);
  }

  if (user.organizerStatus === "approved") {
    throw new AppError("Your account is already an approved organizer.", 409);
  }

  let logoUrl = user.organizerProfile?.logoUrl || "";
  if (file && file.buffer) {
    const uploaded = await uploadImageBuffer(file.buffer, {
      folder: "eventhub/organizers/logos",
    });
    logoUrl = uploaded.url;
  }

  const slug = await generateUniqueSlug(payload.orgName, user._id);

  user.organizerStatus = "pending";
  user.organizerProfile = {
    orgName: payload.orgName,
    slug,
    bio: payload.bio,
    logoUrl,
    website: payload.website || "",
    socials: {
      twitter: payload.socials?.twitter || "",
      instagram: payload.socials?.instagram || "",
      linkedin: payload.socials?.linkedin || "",
    },
    appliedAt: new Date(),
    reviewedAt: undefined,
    rejectionReason: "",
  };

  await user.save();

  return {
    user: user.toSafeObject(),
  };
};

const updateProfile = async (userId, payload, file) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError("Account not found.", 404);
  }

  if (user.role !== "organizer" || user.organizerStatus !== "approved") {
    throw new AppError("Only approved organizers can update an organizer profile.", 403);
  }

  const hasFields =
    payload.orgName !== undefined ||
    payload.bio !== undefined ||
    payload.website !== undefined ||
    payload.socials !== undefined ||
    Boolean(file);

  if (!hasFields) {
    throw new AppError("No profile updates were provided.", 400);
  }

  const profile = user.organizerProfile || {};

  if (file && file.buffer) {
    const uploaded = await uploadImageBuffer(file.buffer, {
      folder: "eventhub/organizers/logos",
    });
    profile.logoUrl = uploaded.url;
  }

  if (payload.orgName !== undefined) {
    profile.orgName = payload.orgName;
    if (!profile.slug) {
      profile.slug = await generateUniqueSlug(payload.orgName, user._id);
    }
  }

  if (payload.bio !== undefined) {
    profile.bio = payload.bio;
  }

  if (payload.website !== undefined) {
    profile.website = payload.website;
  }

  if (payload.socials !== undefined) {
    profile.socials = {
      twitter: payload.socials.twitter ?? profile.socials?.twitter ?? "",
      instagram: payload.socials.instagram ?? profile.socials?.instagram ?? "",
      linkedin: payload.socials.linkedin ?? profile.socials?.linkedin ?? "",
    };
  }

  user.organizerProfile = profile;
  await user.save();

  return {
    user: user.toSafeObject(),
  };
};

const getPublicProfile = async (slugOrId, viewerUserId = null) => {
  const normalized = String(slugOrId || "").trim();
  const query = {
    role: "organizer",
    organizerStatus: "approved",
  };

  if (mongoose.Types.ObjectId.isValid(normalized)) {
    query.$or = [{ _id: normalized }, { "organizerProfile.slug": normalized.toLowerCase() }];
  } else {
    query["organizerProfile.slug"] = normalized.toLowerCase();
  }

  const organizer = await User.findOne(query)
    .select("name avatarUrl role organizerStatus organizerProfile createdAt")
    .lean();

  if (!organizer) {
    throw new AppError("Organizer profile not found.", 404);
  }

  const [followerCount, isFollowingDoc, events] = await Promise.all([
    Follow.countDocuments({ organizerId: organizer._id }),
    viewerUserId
      ? Follow.exists({ followerId: viewerUserId, organizerId: organizer._id })
      : Promise.resolve(null),
    Event.find({ organizerId: organizer._id, status: "published" })
      .select(
        "title slug description category tags bannerUrl venueType location startDate endDate minPrice totalCapacity isFeatured ticketTiers"
      )
      .sort({ startDate: 1 })
      .lean(),
  ]);

  const now = new Date();
  const upcomingEvents = [];
  const pastEvents = [];

  for (const event of events) {
    if (new Date(event.startDate) >= now) {
      upcomingEvents.push(event);
    } else {
      pastEvents.push(event);
    }
  }
  pastEvents.sort((a, b) => new Date(b.startDate) - new Date(a.startDate));

  return {
    organizer: {
      _id: organizer._id,
      name: organizer.name,
      avatarUrl: organizer.avatarUrl,
      organizerProfile: organizer.organizerProfile,
      createdAt: organizer.createdAt,
    },
    followerCount,
    isFollowing: Boolean(isFollowingDoc),
    upcomingEvents,
    pastEvents,
  };
};

const toggleFollow = async (followerId, organizerId) => {
  if (String(followerId) === String(organizerId)) {
    throw new AppError("You cannot follow your own organizer profile.", 400);
  }

  const organizer = await User.findOne({
    _id: organizerId,
    role: "organizer",
    organizerStatus: "approved",
  }).select("_id");

  if (!organizer) {
    throw new AppError("Approved organizer not found.", 404);
  }

  const removed = await Follow.findOneAndDelete({
    followerId,
    organizerId: organizer._id,
  });

  let isFollowing = false;
  if (!removed) {
    try {
      await Follow.create({ followerId, organizerId: organizer._id });
    } catch (err) {
      if (err.code !== 11000) throw err;
    }
    isFollowing = true;
  }

  const followerCount = await Follow.countDocuments({ organizerId: organizer._id });

  return {
    isFollowing,
    followerCount,
  };
};

const getMyFollowing = async (followerId) => {
  const follows = await Follow.find({ followerId })
    .sort({ createdAt: -1 })
    .populate("organizerId", "name avatarUrl role organizerStatus organizerProfile")
    .lean();

  const approvedOrganizers = follows
    .map((f) => ({ followedAt: f.createdAt, organizer: f.organizerId }))
    .filter(
      (entry) =>
        entry.organizer &&
        entry.organizer.role === "organizer" &&
        entry.organizer.organizerStatus === "approved"
    );

  const organizerIds = approvedOrganizers.map((entry) => entry.organizer._id);

  let countMap = new Map();
  if (organizerIds.length > 0) {
    const counts = await Follow.aggregate([
      { $match: { organizerId: { $in: organizerIds } } },
      { $group: { _id: "$organizerId", count: { $sum: 1 } } },
    ]);
    countMap = new Map(counts.map((c) => [String(c._id), c.count]));
  }

  const organizers = approvedOrganizers.map(({ followedAt, organizer }) => ({
    _id: organizer._id,
    name: organizer.name,
    avatarUrl: organizer.avatarUrl,
    organizerProfile: organizer.organizerProfile,
    followerCount: countMap.get(String(organizer._id)) || 0,
    followedAt,
  }));

  return { organizers };
};

const listPublicOrganizers = async (
  { search = "", sort = "followers", page = 1, limit = 12 } = {},
  viewerUserId = null
) => {
  const filter = {
    role: "organizer",
    organizerStatus: "approved",
  };

  if (search) {
    const regex = new RegExp(escapeRegex(search), "i");
    filter.$or = [
      { name: regex },
      { "organizerProfile.orgName": regex },
      { "organizerProfile.bio": regex },
      { "organizerProfile.slug": regex },
    ];
  }

  const allMatching = await User.find(filter)
    .select("name avatarUrl organizerProfile createdAt")
    .lean();

  const total = allMatching.length;
  if (total === 0) {
    return {
      organizers: [],
      pagination: {
        page,
        limit,
        total: 0,
        totalPages: 1,
      },
    };
  }

  const organizerIds = allMatching.map((u) => u._id);
  const now = new Date();

  const [followerCountsAgg, upcomingEventsAgg, totalEventsAgg, viewerFollows] = await Promise.all([
    Follow.aggregate([
      { $match: { organizerId: { $in: organizerIds } } },
      { $group: { _id: "$organizerId", count: { $sum: 1 } } },
    ]),
    Event.aggregate([
      {
        $match: {
          organizerId: { $in: organizerIds },
          status: "published",
          startDate: { $gte: now },
        },
      },
      { $group: { _id: "$organizerId", count: { $sum: 1 } } },
    ]),
    Event.aggregate([
      {
        $match: {
          organizerId: { $in: organizerIds },
          status: "published",
        },
      },
      { $group: { _id: "$organizerId", count: { $sum: 1 } } },
    ]),
    viewerUserId
      ? Follow.find({
          followerId: viewerUserId,
          organizerId: { $in: organizerIds },
        })
          .select("organizerId")
          .lean()
      : Promise.resolve([]),
  ]);

  const followerMap = new Map(followerCountsAgg.map((r) => [String(r._id), r.count]));
  const upcomingMap = new Map(upcomingEventsAgg.map((r) => [String(r._id), r.count]));
  const totalEventsMap = new Map(totalEventsAgg.map((r) => [String(r._id), r.count]));
  const followingSet = new Set(viewerFollows.map((f) => String(f.organizerId)));

  const enriched = allMatching.map((org) => {
    const idStr = String(org._id);
    return {
      _id: org._id,
      name: org.name,
      avatarUrl: org.avatarUrl || "",
      organizerProfile: org.organizerProfile || {},
      followerCount: followerMap.get(idStr) || 0,
      upcomingEventCount: upcomingMap.get(idStr) || 0,
      totalEventCount: totalEventsMap.get(idStr) || 0,
      isFollowing: followingSet.has(idStr),
      createdAt: org.createdAt,
    };
  });

  enriched.sort((a, b) => {
    if (sort === "events") {
      return (
        b.upcomingEventCount - a.upcomingEventCount ||
        b.followerCount - a.followerCount ||
        new Date(b.organizerProfile?.reviewedAt || b.createdAt) -
          new Date(a.organizerProfile?.reviewedAt || a.createdAt)
      );
    }
    if (sort === "newest") {
      return (
        new Date(b.organizerProfile?.reviewedAt || b.createdAt) -
        new Date(a.organizerProfile?.reviewedAt || a.createdAt)
      );
    }
    // Default: "followers"
    return (
      b.followerCount - a.followerCount ||
      b.upcomingEventCount - a.upcomingEventCount ||
      new Date(b.organizerProfile?.reviewedAt || b.createdAt) -
        new Date(a.organizerProfile?.reviewedAt || a.createdAt)
    );
  });

  const skip = (page - 1) * limit;
  const paginated = enriched.slice(skip, skip + limit);

  return {
    organizers: paginated,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
};

module.exports = {
  generateUniqueSlug,
  applyForOrganizer,
  updateProfile,
  getPublicProfile,
  toggleFollow,
  getMyFollowing,
  listPublicOrganizers,
};
