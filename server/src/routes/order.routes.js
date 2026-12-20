const express = require("express");
const orderController = require("../controllers/order.controller");
const { protect } = require("../middleware/auth");
const { paymentLimiter } = require("../middleware/rateLimiter");
const validate = require("../middleware/validate");
const {
  createOrderSchema,
  verifyOrderSchema,
  orderIdParamSchema,
} = require("../validators/order.validator");

const router = express.Router();

router.get("/my", protect, orderController.getMyOrders);

router.post(
  "/",
  protect,
  paymentLimiter,
  validate(createOrderSchema),
  orderController.createOrder
);

router.post(
  "/verify",
  protect,
  paymentLimiter,
  validate(verifyOrderSchema),
  orderController.verifyPayment
);

router.post(
  "/:id/cancel-hold",
  protect,
  validate(orderIdParamSchema),
  orderController.cancelHold
);

module.exports = router;
