const authService = require("../services/auth.service");

const register = async (req, res, next) => {
  try {
    const data = await authService.register(req.body);
    return res.status(201).json({
      success: true,
      data,
      message: "Account created. Please verify your email with the 6-digit code sent to you.",
    });
  } catch (err) {
    return next(err);
  }
};

const verifyOtp = async (req, res, next) => {
  try {
    const data = await authService.verifyOtp(req.body);
    return res.status(200).json({
      success: true,
      data,
      message: "Email verified successfully.",
    });
  } catch (err) {
    return next(err);
  }
};

const resendOtp = async (req, res, next) => {
  try {
    const data = await authService.resendOtp(req.body);
    return res.status(200).json({
      success: true,
      data,
      message: "A fresh verification code has been sent if the account is eligible.",
    });
  } catch (err) {
    return next(err);
  }
};

const login = async (req, res, next) => {
  try {
    const data = await authService.login(req.body);
    const message = data.needsVerification
      ? "Please verify your email address. A verification code has been sent."
      : "Signed in successfully.";
    return res.status(200).json({
      success: true,
      data,
      message,
    });
  } catch (err) {
    return next(err);
  }
};

const forgotPassword = async (req, res, next) => {
  try {
    const data = await authService.forgotPassword(req.body);
    return res.status(200).json({
      success: true,
      data,
      message: "If an account exists with this email, a password reset code has been sent.",
    });
  } catch (err) {
    return next(err);
  }
};

const resetPassword = async (req, res, next) => {
  try {
    const data = await authService.resetPassword(req.body);
    return res.status(200).json({
      success: true,
      data,
      message: "Password reset successfully. You can now sign in.",
    });
  } catch (err) {
    return next(err);
  }
};

const getMe = async (req, res, next) => {
  try {
    const data = await authService.getMe(req.user._id);
    return res.status(200).json({
      success: true,
      data,
      message: "Profile loaded.",
    });
  } catch (err) {
    return next(err);
  }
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
