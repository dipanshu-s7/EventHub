const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const env = require("../config/env");
const User = require("../models/User");
const OTP = require("../models/OTP");
const emailService = require("./email.service");
const { isDemoAccountEmail } = require("../config/demoAccounts");
const { AppError } = require("../middleware/errorHandler");

const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_OTP_ATTEMPTS = 5;
const RESEND_COOLDOWN_MS = 60 * 1000; // 1 minute

const generateOtp = () => String(crypto.randomInt(100000, 1000000));

const hashOtp = (otp) => crypto.createHash("sha256").update(String(otp)).digest("hex");

const timingSafeEqualHex = (hexA, hexB) => {
  const bufA = Buffer.from(hexA, "hex");
  const bufB = Buffer.from(hexB, "hex");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

const signToken = (user) =>
  jwt.sign({ id: user._id.toString(), role: user.role }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });

const issueOtp = async ({ email, action }) => {
  const otp = generateOtp();
  const otpHash = hashOtp(otp);
  const expiresAt = new Date(Date.now() + OTP_TTL_MS);

  await OTP.deleteMany({ email, action });
  await OTP.create({
    email,
    otpHash,
    action,
    attempts: 0,
    expiresAt,
  });

  return otp;
};

const validateAndConsumeOtp = async ({ email, action, otp }) => {
  const otpDoc = await OTP.findOne({ email, action }).sort({ createdAt: -1 });

  if (!otpDoc) {
    throw new AppError("Verification code not found or expired. Please request a new code.", 400);
  }

  // Always explicitly verify expiry in code rather than relying solely on MongoDB TTL sweep
  if (otpDoc.expiresAt <= new Date()) {
    await OTP.deleteOne({ _id: otpDoc._id });
    throw new AppError("Verification code has expired. Please request a new code.", 400);
  }

  if (otpDoc.attempts >= MAX_OTP_ATTEMPTS) {
    await OTP.deleteOne({ _id: otpDoc._id });
    throw new AppError(
      "Too many invalid attempts. Please request a new verification code.",
      429
    );
  }

  const candidateHash = hashOtp(otp);
  const isMatch = timingSafeEqualHex(candidateHash, otpDoc.otpHash);

  if (!isMatch) {
    const nextAttempts = otpDoc.attempts + 1;
    if (nextAttempts >= MAX_OTP_ATTEMPTS) {
      await OTP.deleteOne({ _id: otpDoc._id });
      throw new AppError(
        "Too many invalid attempts. Please request a new verification code.",
        429
      );
    }

    await OTP.updateOne({ _id: otpDoc._id }, { $inc: { attempts: 1 } });
    const remaining = MAX_OTP_ATTEMPTS - nextAttempts;
    throw new AppError(
      `Invalid verification code. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`,
      400
    );
  }

  await OTP.deleteOne({ _id: otpDoc._id });
  return true;
};

const register = async ({ name, email, password }) => {
  const existingUser = await User.findOne({ email });

  if (existingUser && existingUser.isVerified) {
    throw new AppError("An account with this email already exists.", 409);
  }

  let user;
  if (existingUser && !existingUser.isVerified) {
    existingUser.name = name;
    existingUser.password = password;
    // Public registration always enforces baseline attendee role & status
    existingUser.role = "user";
    existingUser.organizerStatus = "none";
    user = await existingUser.save();
  } else {
    user = await User.create({
      name,
      email,
      password,
      role: "user",
      organizerStatus: "none",
      isVerified: false,
    });
  }

  const otp = await issueOtp({ email: user.email, action: "account_verification" });
  await emailService.sendVerificationOtpEmail({
    to: user.email,
    name: user.name,
    otp,
  });

  return {
    email: user.email,
    needsVerification: true,
  };
};

const verifyOtp = async ({ email, otp }) => {
  const user = await User.findOne({ email });
  if (!user) {
    throw new AppError("Invalid verification request.", 400);
  }

  if (user.isVerified) {
    throw new AppError("This account is already verified. Please sign in.", 400);
  }

  await validateAndConsumeOtp({ email, action: "account_verification", otp });

  user.isVerified = true;
  await user.save();

  const token = signToken(user);
  return {
    user: user.toSafeObject(),
    token,
  };
};

const resendOtp = async ({ email, action }) => {
  const user = await User.findOne({ email });

  if (action === "password_reset") {
    if (!user) {
      return { sent: true };
    }
  } else {
    if (!user) {
      throw new AppError("No account found with this email address.", 404);
    }
    if (user.isVerified) {
      throw new AppError("This account is already verified. Please sign in.", 400);
    }
  }

  const existingOtp = await OTP.findOne({ email, action }).sort({ createdAt: -1 });
  if (existingOtp && Date.now() - existingOtp.createdAt.getTime() < RESEND_COOLDOWN_MS) {
    const secondsLeft = Math.ceil(
      (RESEND_COOLDOWN_MS - (Date.now() - existingOtp.createdAt.getTime())) / 1000
    );
    throw new AppError(`Please wait ${secondsLeft}s before requesting another code.`, 429);
  }

  const otp = await issueOtp({ email: user.email, action });

  if (action === "account_verification") {
    await emailService.sendVerificationOtpEmail({
      to: user.email,
      name: user.name,
      otp,
    });
  } else {
    await emailService.sendPasswordResetOtpEmail({
      to: user.email,
      name: user.name,
      otp,
    });
  }

  return { sent: true };
};

const login = async ({ email, password }) => {
  const user = await User.findOne({ email }).select("+password");
  if (!user) {
    throw new AppError("Invalid email or password.", 401);
  }

  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    throw new AppError("Invalid email or password.", 401);
  }

  if (!user.isVerified) {
    const existingOtp = await OTP.findOne({
      email: user.email,
      action: "account_verification",
    }).sort({ createdAt: -1 });

    const withinCooldown =
      existingOtp && Date.now() - existingOtp.createdAt.getTime() < RESEND_COOLDOWN_MS;

    if (!withinCooldown) {
      const otp = await issueOtp({ email: user.email, action: "account_verification" });
      await emailService.sendVerificationOtpEmail({
        to: user.email,
        name: user.name,
        otp,
      });
    }

    return {
      needsVerification: true,
      email: user.email,
    };
  }

  const token = signToken(user);
  return {
    user: user.toSafeObject(),
    token,
  };
};

const forgotPassword = async ({ email }) => {
  if (isDemoAccountEmail(email)) {
    throw new AppError("Password reset is disabled for demo accounts.", 403);
  }

  const user = await User.findOne({ email });
  if (!user) {
    // Generic response avoids leaking whether an email is registered
    return { sent: true };
  }

  const otp = await issueOtp({ email: user.email, action: "password_reset" });
  await emailService.sendPasswordResetOtpEmail({
    to: user.email,
    name: user.name,
    otp,
  });

  return { sent: true };
};

const resetPassword = async ({ email, otp, newPassword }) => {
  if (isDemoAccountEmail(email)) {
    throw new AppError("Password reset is disabled for demo accounts.", 403);
  }

  const user = await User.findOne({ email }).select("+password");
  if (!user) {
    throw new AppError("Invalid or expired reset code.", 400);
  }

  await validateAndConsumeOtp({ email, action: "password_reset", otp });

  user.password = newPassword;
  if (!user.isVerified) {
    user.isVerified = true;
  }
  await user.save();

  return { reset: true };
};

const getMe = async (userId) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError("User not found.", 404);
  }
  return { user: user.toSafeObject() };
};

module.exports = {
  register,
  verifyOtp,
  resendOtp,
  login,
  forgotPassword,
  resetPassword,
  getMe,
};
