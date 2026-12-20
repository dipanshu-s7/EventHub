const jwt = require("jsonwebtoken");
const env = require("../config/env");
const User = require("../models/User");
const { AppError } = require("./errorHandler");

const extractBearerToken = (req) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  return authHeader.slice(7).trim() || null;
};

const protect = async (req, res, next) => {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return next(new AppError("Authentication required. Please sign in.", 401));
    }

    const decoded = jwt.verify(token, env.JWT_SECRET);
    const user = await User.findById(decoded.id);

    if (!user) {
      return next(new AppError("Account no longer exists.", 401));
    }

    if (!user.isVerified) {
      return next(new AppError("Please verify your email address before continuing.", 403));
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
};

const optionalAuth = async (req, res, next) => {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return next();
    }

    const decoded = jwt.verify(token, env.JWT_SECRET);
    const user = await User.findById(decoded.id);
    if (user && user.isVerified) {
      req.user = user;
    }
    return next();
  } catch {
    return next();
  }
};

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) {
    return next(new AppError("Authentication required.", 401));
  }

  if (!roles.includes(req.user.role)) {
    return next(new AppError("You do not have permission to perform this action.", 403));
  }

  return next();
};

module.exports = {
  protect,
  optionalAuth,
  requireRole,
};
