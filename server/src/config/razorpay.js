const crypto = require("crypto");
const Razorpay = require("razorpay");
const env = require("./env");
const { AppError } = require("../middleware/errorHandler");

let razorpayInstance = null;

const isRazorpayConfigured = () => {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) return false;
  if (
    env.RAZORPAY_KEY_ID.includes("rzp_test_xxxxxxxx") ||
    env.RAZORPAY_KEY_SECRET.includes("your_razorpay_test_secret")
  ) {
    return false;
  }
  return true;
};

const isWebhookSecretConfigured = () => {
  if (!env.RAZORPAY_WEBHOOK_SECRET) return false;
  if (env.RAZORPAY_WEBHOOK_SECRET.includes("your_webhook_secret")) return false;
  return true;
};

const getRazorpayClient = () => {
  if (!isRazorpayConfigured()) {
    throw new AppError(
      "Paid checkout is unavailable until RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are configured in server/.env.",
      503
    );
  }

  if (!razorpayInstance) {
    razorpayInstance = new Razorpay({
      key_id: env.RAZORPAY_KEY_ID,
      key_secret: env.RAZORPAY_KEY_SECRET,
    });
  }

  return razorpayInstance;
};

const timingSafeEqualHex = (expectedHex, providedHex) => {
  if (typeof expectedHex !== "string" || typeof providedHex !== "string") return false;
  if (!/^[a-fA-F0-9]+$/.test(providedHex)) return false;

  const expectedBuf = Buffer.from(expectedHex, "hex");
  const providedBuf = Buffer.from(providedHex, "hex");
  if (expectedBuf.length !== providedBuf.length) return false;

  return crypto.timingSafeEqual(expectedBuf, providedBuf);
};

const verifyPaymentSignature = ({ razorpayOrderId, razorpayPaymentId, razorpaySignature }) => {
  if (!isRazorpayConfigured()) return false;
  const payload = `${razorpayOrderId}|${razorpayPaymentId}`;
  const expected = crypto
    .createHmac("sha256", env.RAZORPAY_KEY_SECRET)
    .update(payload)
    .digest("hex");

  return timingSafeEqualHex(expected, razorpaySignature);
};

const verifyWebhookSignature = ({ rawBody, signature }) => {
  if (!isWebhookSecretConfigured() || !signature) return false;
  const bodyBuffer = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody || ""), "utf8");
  const expected = crypto
    .createHmac("sha256", env.RAZORPAY_WEBHOOK_SECRET)
    .update(bodyBuffer)
    .digest("hex");

  return timingSafeEqualHex(expected, signature);
};

module.exports = {
  isRazorpayConfigured,
  isWebhookSecretConfigured,
  getRazorpayClient,
  verifyPaymentSignature,
  verifyWebhookSignature,
};
