const orderService = require("../services/order.service");

const createOrder = async (req, res, next) => {
  try {
    const data = await orderService.createOrder(req.user, req.body);
    const isFree = data.order.paymentProvider === "free";
    return res.status(201).json({
      success: true,
      data,
      message: isFree
        ? "Tickets confirmed! Your digital passes are ready."
        : "Seats reserved for 10 minutes. Complete payment to confirm your tickets.",
    });
  } catch (err) {
    return next(err);
  }
};

const verifyPayment = async (req, res, next) => {
  try {
    const data = await orderService.verifyPayment(req.user, req.body);
    return res.status(200).json({
      success: true,
      data,
      message: "Payment verified and tickets confirmed!",
    });
  } catch (err) {
    return next(err);
  }
};

const handleWebhook = async (req, res, next) => {
  try {
    const signature = req.headers["x-razorpay-signature"];
    const data = await orderService.handleWebhook(req.body, signature);
    return res.status(200).json({
      success: true,
      data,
      message: "Webhook processed.",
    });
  } catch (err) {
    return next(err);
  }
};

const cancelHold = async (req, res, next) => {
  try {
    const data = await orderService.cancelHold(req.user._id, req.params.id);
    return res.status(200).json({
      success: true,
      data,
      message: data.released
        ? "Seat hold cancelled and seats released."
        : "Order hold was already released.",
    });
  } catch (err) {
    return next(err);
  }
};

const getMyOrders = async (req, res, next) => {
  try {
    const data = await orderService.getMyOrders(req.user._id);
    return res.status(200).json({
      success: true,
      data: data.orders,
      message: "Orders loaded.",
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  createOrder,
  verifyPayment,
  handleWebhook,
  cancelHold,
  getMyOrders,
};
