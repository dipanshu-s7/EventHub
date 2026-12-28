const rateLimit = require("express-rate-limit");

const createRateLimitHandler = (message) => (req, res) => {
  res.status(429).json({
    success: false,
    message,
  });
};

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  handler: createRateLimitHandler("Too many requests. Please try again later."),
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler: createRateLimitHandler(
    "Too many authentication attempts. Please wait a few minutes and try again."
  ),
});

const otpResendLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 1,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    return `${req.ip}:${email}`;
  },
  handler: createRateLimitHandler("Please wait 60 seconds before requesting another OTP."),
});

const paymentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler: createRateLimitHandler(
    "Too many checkout requests. Please wait a few minutes and try again."
  ),
});

module.exports = {
  apiLimiter,
  authLimiter,
  otpResendLimiter,
  paymentLimiter,
};
