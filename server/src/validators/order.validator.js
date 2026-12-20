const { z } = require("zod");

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const createOrderSchema = {
  body: z.object({
    eventId: z
      .string({ required_error: "Event ID is required" })
      .regex(objectIdRegex, "Invalid event ID"),
    tierId: z
      .string({ required_error: "Ticket tier ID is required" })
      .regex(objectIdRegex, "Invalid ticket tier ID"),
    quantity: z.coerce
      .number({ required_error: "Quantity is required" })
      .int("Quantity must be a whole number")
      .min(1, "Quantity must be at least 1")
      .max(5, "You can book at most 5 tickets per order"),
  }),
};

const verifyOrderSchema = {
  body: z.object({
    orderId: z
      .string({ required_error: "Order ID is required" })
      .regex(objectIdRegex, "Invalid order ID"),
    razorpay_order_id: z
      .string({ required_error: "Razorpay order ID is required" })
      .trim()
      .min(1, "Razorpay order ID is required"),
    razorpay_payment_id: z
      .string({ required_error: "Razorpay payment ID is required" })
      .trim()
      .min(1, "Razorpay payment ID is required"),
    razorpay_signature: z
      .string({ required_error: "Razorpay signature is required" })
      .trim()
      .min(1, "Razorpay signature is required"),
  }),
};

const orderIdParamSchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid order ID"),
  }),
};

module.exports = {
  createOrderSchema,
  verifyOrderSchema,
  orderIdParamSchema,
};
