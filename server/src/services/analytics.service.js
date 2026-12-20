const mongoose = require("mongoose");
const User = require("../models/User");
const Event = require("../models/Event");
const Order = require("../models/Order");
const Ticket = require("../models/Ticket");
const Follow = require("../models/Follow");
const { AppError } = require("../middleware/errorHandler");

const formatDateKey = (date) => date.toISOString().slice(0, 10);

const buildDateRangeSeries = (days, dataByDate, defaults) => {
  const series = [];
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(today);
    d.setUTCDate(today.getUTCDate() - i);
    const key = formatDateKey(d);
    series.push({
      date: key,
      ...defaults,
      ...(dataByDate.get(key) || {}),
    });
  }
  return series;
};

const getStartDateForDays = (days) => {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - (days - 1));
  return start;
};

const getOrganizerOverview = async (organizerId, { days = 30 } = {}) => {
  const orgObjectId = new mongoose.Types.ObjectId(organizerId);
  const rangeStart = getStartDateForDays(days);

  const organizerEvents = await Event.find({ organizerId: orgObjectId })
    .select("_id title slug status startDate totalCapacity")
    .lean();

  const eventIds = organizerEvents.map((e) => e._id);
  const publishedEvents = organizerEvents.filter((e) => e.status === "published").length;

  const [
    orderTotalsAgg,
    dailySalesAgg,
    topEventsAgg,
    ticketStatsAgg,
    followerCount,
  ] = await Promise.all([
    Order.aggregate([
      { $match: { organizerId: orgObjectId, status: "confirmed" } },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: "$totalAmount" },
          totalOrders: { $sum: 1 },
          ticketsSold: { $sum: "$quantity" },
        },
      },
    ]),
    Order.aggregate([
      {
        $match: {
          organizerId: orgObjectId,
          status: "confirmed",
          $expr: { $gte: [{ $ifNull: ["$paidAt", "$createdAt"] }, rangeStart] },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m-%d",
              date: { $ifNull: ["$paidAt", "$createdAt"] },
            },
          },
          revenue: { $sum: "$totalAmount" },
          tickets: { $sum: "$quantity" },
          orders: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Order.aggregate([
      { $match: { organizerId: orgObjectId, status: "confirmed" } },
      {
        $group: {
          _id: "$eventId",
          revenue: { $sum: "$totalAmount" },
          ticketsSold: { $sum: "$quantity" },
          orders: { $sum: 1 },
        },
      },
      { $sort: { revenue: -1, ticketsSold: -1 } },
      { $limit: 5 },
    ]),
    eventIds.length > 0
      ? Ticket.aggregate([
          { $match: { eventId: { $in: eventIds }, status: { $in: ["valid", "checked_in"] } } },
          { $group: { _id: "$status", count: { $sum: 1 } } },
        ])
      : Promise.resolve([]),
    Follow.countDocuments({ organizerId: orgObjectId }),
  ]);

  const totals = orderTotalsAgg[0] || { totalRevenue: 0, totalOrders: 0, ticketsSold: 0 };

  let validTickets = 0;
  let checkedInTickets = 0;
  for (const row of ticketStatsAgg) {
    if (row._id === "valid") validTickets = row.count;
    if (row._id === "checked_in") checkedInTickets = row.count;
  }
  const activeTickets = validTickets + checkedInTickets;
  const checkInRate = activeTickets > 0 ? Math.round((checkedInTickets / activeTickets) * 100) : 0;

  const dailyMap = new Map(
    dailySalesAgg.map((row) => [
      row._id,
      { revenue: row.revenue, tickets: row.tickets, orders: row.orders },
    ])
  );
  const dailySales = buildDateRangeSeries(days, dailyMap, {
    revenue: 0,
    tickets: 0,
    orders: 0,
  });

  const eventMap = new Map(organizerEvents.map((e) => [String(e._id), e]));
  const topEvents = topEventsAgg
    .map((row) => {
      const ev = eventMap.get(String(row._id));
      if (!ev) return null;
      return {
        eventId: ev._id,
        title: ev.title,
        slug: ev.slug,
        status: ev.status,
        startDate: ev.startDate,
        totalCapacity: ev.totalCapacity || 0,
        revenue: row.revenue,
        ticketsSold: row.ticketsSold,
        orders: row.orders,
      };
    })
    .filter(Boolean);

  return {
    days,
    kpis: {
      totalRevenue: totals.totalRevenue,
      totalOrders: totals.totalOrders,
      ticketsSold: totals.ticketsSold,
      totalCheckIns: checkedInTickets,
      checkInRate,
      followerCount,
      totalEvents: organizerEvents.length,
      publishedEvents,
    },
    dailySales,
    topEvents,
  };
};

const getOrganizerEventAnalytics = async (eventId, organizerId) => {
  const event = await Event.findById(eventId)
    .select("organizerId title slug status startDate endDate ticketTiers totalCapacity")
    .lean();

  if (!event) {
    throw new AppError("Event not found.", 404);
  }

  if (String(event.organizerId) !== String(organizerId)) {
    throw new AppError("You do not have permission to view analytics for this event.", 403);
  }

  const eventObjectId = event._id;
  const days = 30;
  const rangeStart = getStartDateForDays(days);

  const [tierSalesAgg, dailySalesAgg, ticketStatsAgg] = await Promise.all([
    Order.aggregate([
      { $match: { eventId: eventObjectId, status: "confirmed" } },
      {
        $group: {
          _id: "$tierId",
          revenue: { $sum: "$totalAmount" },
          ticketsSold: { $sum: "$quantity" },
          orders: { $sum: 1 },
        },
      },
    ]),
    Order.aggregate([
      {
        $match: {
          eventId: eventObjectId,
          status: "confirmed",
          $expr: { $gte: [{ $ifNull: ["$paidAt", "$createdAt"] }, rangeStart] },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m-%d",
              date: { $ifNull: ["$paidAt", "$createdAt"] },
            },
          },
          revenue: { $sum: "$totalAmount" },
          tickets: { $sum: "$quantity" },
          orders: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Ticket.aggregate([
      { $match: { eventId: eventObjectId, status: { $in: ["valid", "checked_in"] } } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
  ]);

  const tierSalesMap = new Map(tierSalesAgg.map((row) => [String(row._id), row]));

  let totalRevenue = 0;
  let totalOrders = 0;
  let totalTicketsSold = 0;

  const tierBreakdown = (event.ticketTiers || []).map((tier) => {
    const agg = tierSalesMap.get(String(tier._id)) || {
      revenue: 0,
      ticketsSold: 0,
      orders: 0,
    };
    totalRevenue += agg.revenue;
    totalOrders += agg.orders;
    totalTicketsSold += agg.ticketsSold;

    const utilization =
      tier.capacity > 0 ? Math.min(100, Math.round((agg.ticketsSold / tier.capacity) * 100)) : 0;

    return {
      tierId: tier._id,
      name: tier.name,
      price: tier.price,
      capacity: tier.capacity,
      availableSeats: tier.availableSeats,
      sold: agg.ticketsSold,
      orders: agg.orders,
      revenue: agg.revenue,
      utilization,
    };
  });

  // Include any legacy/deleted tier orders if present
  for (const row of tierSalesAgg) {
    const known = (event.ticketTiers || []).some((t) => String(t._id) === String(row._id));
    if (!known) {
      totalRevenue += row.revenue;
      totalOrders += row.orders;
      totalTicketsSold += row.ticketsSold;
    }
  }

  let validTickets = 0;
  let checkedInTickets = 0;
  for (const row of ticketStatsAgg) {
    if (row._id === "valid") validTickets = row.count;
    if (row._id === "checked_in") checkedInTickets = row.count;
  }

  const activeTickets = validTickets + checkedInTickets;
  const checkInRate = activeTickets > 0 ? Math.round((checkedInTickets / activeTickets) * 100) : 0;
  const capacityUtilization =
    event.totalCapacity > 0
      ? Math.min(100, Math.round((totalTicketsSold / event.totalCapacity) * 100))
      : 0;

  const dailyMap = new Map(
    dailySalesAgg.map((row) => [
      row._id,
      { revenue: row.revenue, tickets: row.tickets, orders: row.orders },
    ])
  );
  const dailySales = buildDateRangeSeries(days, dailyMap, {
    revenue: 0,
    tickets: 0,
    orders: 0,
  });

  return {
    event: {
      _id: event._id,
      title: event.title,
      slug: event.slug,
      status: event.status,
      startDate: event.startDate,
      totalCapacity: event.totalCapacity,
    },
    kpis: {
      totalRevenue,
      totalOrders,
      ticketsSold: totalTicketsSold,
      totalCapacity: event.totalCapacity || 0,
      capacityUtilization,
      checkedIn: checkedInTickets,
      valid: validTickets,
      checkInRate,
    },
    tierBreakdown,
    dailySales,
  };
};

const getAdminOverview = async ({ days = 30 } = {}) => {
  const rangeStart = getStartDateForDays(days);

  const [
    totalUsers,
    approvedOrganizers,
    pendingOrganizers,
    eventStatsAgg,
    orderTotalsAgg,
    dailyOrdersAgg,
    categoryAgg,
    totalCheckIns,
    recentOrdersRaw,
  ] = await Promise.all([
    User.countDocuments({}),
    User.countDocuments({ role: "organizer", organizerStatus: "approved" }),
    User.countDocuments({ organizerStatus: "pending" }),
    Event.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    Order.aggregate([
      { $match: { status: "confirmed" } },
      {
        $group: {
          _id: null,
          gtv: { $sum: "$totalAmount" },
          confirmedOrders: { $sum: 1 },
          ticketsSold: { $sum: "$quantity" },
        },
      },
    ]),
    Order.aggregate([
      {
        $match: {
          status: "confirmed",
          $expr: { $gte: [{ $ifNull: ["$paidAt", "$createdAt"] }, rangeStart] },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m-%d",
              date: { $ifNull: ["$paidAt", "$createdAt"] },
            },
          },
          revenue: { $sum: "$totalAmount" },
          orders: { $sum: 1 },
          tickets: { $sum: "$quantity" },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Event.aggregate([
      { $match: { status: "published" } },
      { $group: { _id: "$category", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    Ticket.countDocuments({ status: "checked_in" }),
    Order.find({ status: "confirmed" })
      .populate("userId", "name email")
      .populate("eventId", "title slug")
      .sort({ paidAt: -1, createdAt: -1 })
      .limit(6)
      .lean(),
  ]);

  let totalEvents = 0;
  let publishedEvents = 0;
  for (const row of eventStatsAgg) {
    totalEvents += row.count;
    if (row._id === "published") publishedEvents = row.count;
  }

  const orderTotals = orderTotalsAgg[0] || {
    gtv: 0,
    confirmedOrders: 0,
    ticketsSold: 0,
  };

  const dailyMap = new Map(
    dailyOrdersAgg.map((row) => [
      row._id,
      { revenue: row.revenue, orders: row.orders, tickets: row.tickets },
    ])
  );
  const dailyTrend = buildDateRangeSeries(days, dailyMap, {
    revenue: 0,
    orders: 0,
    tickets: 0,
  });

  const categoryBreakdown = categoryAgg.map((row) => ({
    category: row._id,
    events: row.count,
  }));

  const recentOrders = recentOrdersRaw.map((o) => ({
    _id: o._id,
    buyerName: o.userId?.name || "Attendee",
    buyerEmail: o.userId?.email || "",
    eventTitle: o.eventId?.title || "Event",
    eventSlug: o.eventId?.slug || "",
    tierName: o.tierName,
    quantity: o.quantity,
    totalAmount: o.totalAmount,
    paymentProvider: o.paymentProvider,
    paidAt: o.paidAt || o.createdAt,
  }));

  return {
    days,
    kpis: {
      totalUsers,
      approvedOrganizers,
      pendingOrganizers,
      totalEvents,
      publishedEvents,
      grossTicketVolume: orderTotals.gtv,
      confirmedOrders: orderTotals.confirmedOrders,
      ticketsSold: orderTotals.ticketsSold,
      totalCheckIns,
    },
    dailyTrend,
    categoryBreakdown,
    recentOrders,
  };
};

module.exports = {
  getOrganizerOverview,
  getOrganizerEventAnalytics,
  getAdminOverview,
};
