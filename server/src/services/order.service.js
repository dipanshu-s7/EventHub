const mongoose = require("mongoose");
const env = require("../config/env");
const Event = require("../models/Event");
const Order = require("../models/Order");
const Ticket = require("../models/Ticket");
const User = require("../models/User");
const emailService = require("./email.service");
const ticketService = require("./ticket.service");
const {
  getRazorpayClient,
  verifyPaymentSignature,
  verifyWebhookSignature,
} = require("../config/razorpay");
const { AppError } = require("../middleware/errorHandler");

const HOLD_DURATION_MS = 10 * 60 * 1000; // 10 minutes

const releaseReservedSeats = async (eventId, tierId, quantity) => {
  await Event.updateOne(
    { _id: eventId, "ticketTiers._id": tierId },
    { $inc: { "ticketTiers.$.availableSeats": quantity } }
  );
};

const ensureTicketsForOrder = (order, attendeeUser = null) =>
  ticketService.issueTicketsForOrder(order, attendeeUser);

const dispatchOrderConfirmationEmailAsync = (order, tickets, eventDoc, userDoc) => {
  setImmediate(async () => {
    try {
      const user = userDoc || (await User.findById(order.userId).select("name email").lean());
      const event = eventDoc || (await Event.findById(order.eventId).select("title startDate").lean());
      if (!user?.email || !event) return;

      const qrAttachments = await ticketService.generateQrAttachments(tickets);

      await emailService.sendOrderConfirmationEmail({
        to: user.email,
        name: user.name,
        eventTitle: event.title,
        eventDate: event.startDate,
        tierName: order.tierName,
        quantity: order.quantity,
        totalAmount: order.totalAmount,
        ticketCodes: tickets.map((t) => t.ticketCode),
        qrAttachments,
      });
    } catch (err) {
      console.error("[OrderEmail] Failed to send confirmation email:", err.message);
    }
  });
};

const createOrder = async (user, { eventId, tierId, quantity }) => {
  // Fast pre-flight validation for crisp user-facing errors (real seat lock is atomic below)
  const eventPreview = await Event.findById(eventId).select("title status startDate ticketTiers organizerId");
  if (!eventPreview || eventPreview.status !== "published") {
    throw new AppError("This event is not open for booking.", 404);
  }

  if (new Date(eventPreview.startDate) <= new Date()) {
    throw new AppError("Booking has closed because this event has already started.", 400);
  }

  const previewTier = eventPreview.ticketTiers.id(tierId);
  if (!previewTier) {
    throw new AppError("Selected ticket tier not found.", 404);
  }

  const maxAllowed = Math.min(previewTier.maxPerOrder || 5, 5);
  if (quantity > maxAllowed) {
    throw new AppError(`You can book at most ${maxAllowed} ticket(s) per order for this tier.`, 400);
  }

  // MANDATORY atomic seat reservation — never read-then-save
  const reservedEvent = await Event.findOneAndUpdate(
    {
      _id: eventId,
      status: "published",
      startDate: { $gt: new Date() },
      ticketTiers: {
        $elemMatch: { _id: tierId, availableSeats: { $gte: quantity } },
      },
    },
    { $inc: { "ticketTiers.$.availableSeats": -quantity } },
    { new: true }
  );

  if (!reservedEvent) {
    throw new AppError("Not enough seats available for the selected ticket tier.", 409);
  }

  const tier = reservedEvent.ticketTiers.id(tierId);
  const unitPrice = Number(tier.price);
  const totalAmount = unitPrice * quantity;

  // Free Tier: confirm immediately and generate tickets
  if (totalAmount === 0) {
    try {
      const order = await Order.create({
        userId: user._id,
        eventId: reservedEvent._id,
        organizerId: reservedEvent.organizerId,
        tierId: tier._id,
        tierName: tier.name,
        quantity,
        unitPrice: 0,
        totalAmount: 0,
        currency: "INR",
        status: "confirmed",
        paymentProvider: "free",
        paidAt: new Date(),
      });

      const tickets = await ensureTicketsForOrder(order, user);
      dispatchOrderConfirmationEmailAsync(order, tickets, reservedEvent, user);

      return { order, tickets };
    } catch (err) {
      await releaseReservedSeats(reservedEvent._id, tier._id, quantity);
      throw err;
    }
  }

  // Paid Tier: create Razorpay Order + pending Order with 10-minute seat hold
  try {
    const razorpay = getRazorpayClient();
    const orderId = new mongoose.Types.ObjectId();
    const amountInPaise = Math.round(totalAmount * 100);

    const rzpOrder = await razorpay.orders.create({
      amount: amountInPaise,
      currency: "INR",
      receipt: orderId.toString(),
      notes: {
        orderId: orderId.toString(),
        eventId: String(reservedEvent._id),
        tierId: String(tier._id),
        userId: String(user._id),
      },
    });

    const holdExpiresAt = new Date(Date.now() + HOLD_DURATION_MS);

    const order = await Order.create({
      _id: orderId,
      userId: user._id,
      eventId: reservedEvent._id,
      organizerId: reservedEvent.organizerId,
      tierId: tier._id,
      tierName: tier.name,
      quantity,
      unitPrice,
      totalAmount,
      currency: "INR",
      status: "pending",
      paymentProvider: "razorpay",
      razorpayOrderId: rzpOrder.id,
      holdExpiresAt,
    });

    return {
      order,
      razorpay: {
        orderId: rzpOrder.id,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency,
        keyId: env.RAZORPAY_KEY_ID,
      },
    };
  } catch (err) {
    // Always release held seats if Razorpay order creation or DB write fails
    await releaseReservedSeats(reservedEvent._id, tier._id, quantity);
    if (err instanceof AppError) throw err;
    console.error("[Razorpay] Order creation error:", err?.error || err?.message || err);
    throw new AppError("Unable to initiate payment with Razorpay. Please try again.", 502);
  }
};

const verifyPayment = async (
  user,
  { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature }
) => {
  const order = await Order.findById(orderId);
  if (!order) {
    throw new AppError("Order not found.", 404);
  }

  if (String(order.userId) !== String(user._id)) {
    throw new AppError("You do not have permission to verify this order.", 403);
  }

  if (order.paymentProvider !== "razorpay" || order.razorpayOrderId !== razorpay_order_id) {
    throw new AppError("Order and Razorpay order ID do not match.", 400);
  }

  const signatureValid = verifyPaymentSignature({
    razorpayOrderId: razorpay_order_id,
    razorpayPaymentId: razorpay_payment_id,
    razorpaySignature: razorpay_signature,
  });

  if (!signatureValid) {
    throw new AppError("Payment signature verification failed.", 400);
  }

  // Idempotent return if already confirmed
  if (order.status === "confirmed") {
    const tickets = await ensureTicketsForOrder(order, user);
    return { order, tickets };
  }

  // Conditional atomic transition pending -> confirmed (prevents race with cron expiry / webhook)
  const confirmedOrder = await Order.findOneAndUpdate(
    { _id: order._id, status: "pending" },
    {
      $set: {
        status: "confirmed",
        razorpayPaymentId: razorpay_payment_id,
        razorpaySignature: razorpay_signature,
        paidAt: new Date(),
      },
    },
    { new: true }
  );

  if (!confirmedOrder) {
    const freshOrder = await Order.findById(order._id);
    if (freshOrder && freshOrder.status === "confirmed") {
      const tickets = await ensureTicketsForOrder(freshOrder, user);
      return { order: freshOrder, tickets };
    }
    throw new AppError(
      "This seat hold expired or was cancelled before payment verification completed.",
      409
    );
  }

  const tickets = await ensureTicketsForOrder(confirmedOrder, user);
  dispatchOrderConfirmationEmailAsync(confirmedOrder, tickets, null, user);

  return { order: confirmedOrder, tickets };
};

const handleWebhook = async (rawBody, signature) => {
  const isValid = verifyWebhookSignature({ rawBody, signature });
  if (!isValid) {
    throw new AppError("Invalid Razorpay webhook signature.", 400);
  }

  let payload;
  try {
    const text = Buffer.isBuffer(rawBody) ? rawBody.toString("utf8") : String(rawBody || "");
    payload = JSON.parse(text);
  } catch {
    throw new AppError("Invalid webhook JSON payload.", 400);
  }

  const eventType = payload?.event;
  const paymentEntity = payload?.payload?.payment?.entity;
  const razorpayOrderId = paymentEntity?.order_id;

  if (!razorpayOrderId) {
    return { received: true, ignored: true };
  }

  const order = await Order.findOne({ razorpayOrderId });
  if (!order) {
    return { received: true, ignored: true };
  }

  if (eventType === "payment.captured") {
    const confirmedOrder = await Order.findOneAndUpdate(
      { _id: order._id, status: "pending" },
      {
        $set: {
          status: "confirmed",
          razorpayPaymentId: paymentEntity.id || order.razorpayPaymentId,
          paidAt: new Date(),
        },
      },
      { new: true }
    );

    if (confirmedOrder) {
      const tickets = await ensureTicketsForOrder(confirmedOrder);
      dispatchOrderConfirmationEmailAsync(confirmedOrder, tickets);
      return { received: true, confirmed: true };
    }

    return { received: true, alreadyHandled: true };
  }

  if (eventType === "payment.failed") {
    const failedOrder = await Order.findOneAndUpdate(
      { _id: order._id, status: "pending" },
      {
        $set: {
          status: "failed",
          razorpayPaymentId: paymentEntity.id || order.razorpayPaymentId || "",
        },
      },
      { new: true }
    );

    if (failedOrder) {
      await releaseReservedSeats(failedOrder.eventId, failedOrder.tierId, failedOrder.quantity);
      return { received: true, released: true };
    }

    return { received: true, alreadyHandled: true };
  }

  return { received: true, ignored: true };
};

const cancelHold = async (userId, orderId) => {
  const existing = await Order.findById(orderId);
  if (!existing) {
    throw new AppError("Order not found.", 404);
  }

  if (String(existing.userId) !== String(userId)) {
    throw new AppError("You do not have permission to cancel this seat hold.", 403);
  }

  if (existing.status === "confirmed") {
    throw new AppError("Confirmed orders cannot be cancelled via hold release.", 409);
  }

  // Conditional atomic transition pending -> cancelled (guarantees seats are never double-released)
  const cancelledOrder = await Order.findOneAndUpdate(
    { _id: existing._id, userId, status: "pending" },
    { $set: { status: "cancelled" } },
    { new: true }
  );

  if (cancelledOrder) {
    await releaseReservedSeats(
      cancelledOrder.eventId,
      cancelledOrder.tierId,
      cancelledOrder.quantity
    );
    return { order: cancelledOrder, released: true };
  }

  const latest = await Order.findById(existing._id);
  return { order: latest || existing, released: false };
};

const releaseExpiredHolds = async () => {
  const now = new Date();
  const staleOrders = await Order.find({
    status: "pending",
    holdExpiresAt: { $lte: now },
  })
    .select("_id")
    .lean();

  let releasedCount = 0;

  for (const stale of staleOrders) {
    // MANDATORY conditional atomic transition pending -> expired
    const expiredOrder = await Order.findOneAndUpdate(
      { _id: stale._id, status: "pending" },
      { $set: { status: "expired" } },
      { new: true }
    );

    if (expiredOrder) {
      await releaseReservedSeats(
        expiredOrder.eventId,
        expiredOrder.tierId,
        expiredOrder.quantity
      );
      releasedCount += 1;
    }
  }

  return { scanned: staleOrders.length, released: releasedCount };
};

const getMyOrders = async (userId) => {
  const orders = await Order.find({ userId })
    .populate(
      "eventId",
      "title slug bannerUrl startDate endDate venueType location category status"
    )
    .populate("organizerId", "name organizerProfile.orgName organizerProfile.slug")
    .sort({ createdAt: -1 })
    .lean();

  const confirmedOrderIds = orders
    .filter((o) => o.status === "confirmed")
    .map((o) => o._id);

  let ticketsByOrder = new Map();
  if (confirmedOrderIds.length > 0) {
    const tickets = await Ticket.find({ orderId: { $in: confirmedOrderIds } })
      .select("orderId ticketCode status tierName")
      .sort({ createdAt: 1 })
      .lean();

    ticketsByOrder = tickets.reduce((map, t) => {
      const key = String(t.orderId);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(t);
      return map;
    }, new Map());
  }

  const enriched = orders.map((o) => ({
    ...o,
    event: o.eventId && typeof o.eventId === "object" ? o.eventId : null,
    eventId: o.eventId?._id || o.eventId,
    organizer:
      o.organizerId && typeof o.organizerId === "object"
        ? {
            _id: o.organizerId._id,
            orgName: o.organizerId.organizerProfile?.orgName || o.organizerId.name,
            slug: o.organizerId.organizerProfile?.slug || "",
          }
        : null,
    organizerId: o.organizerId?._id || o.organizerId,
    tickets: ticketsByOrder.get(String(o._id)) || [],
  }));

  return { orders: enriched };
};

module.exports = {
  createOrder,
  verifyPayment,
  handleWebhook,
  cancelHold,
  releaseExpiredHolds,
  getMyOrders,
};
