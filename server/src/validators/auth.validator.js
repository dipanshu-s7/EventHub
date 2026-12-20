const { z } = require("zod");

const emailField = z
  .string({ required_error: "Email is required" })
  .trim()
  .toLowerCase()
  .email("Please provide a valid email address");

const passwordField = z
  .string({ required_error: "Password is required" })
  .min(8, "Password must be at least 8 characters long")
  .max(128, "Password must not exceed 128 characters");

const otpField = z
  .string({ required_error: "OTP is required" })
  .trim()
  .regex(/^\d{6}$/, "OTP must be a 6-digit code");

const registerSchema = {
  body: z.object({
    name: z
      .string({ required_error: "Name is required" })
      .trim()
      .min(2, "Name must be at least 2 characters long")
      .max(80, "Name must not exceed 80 characters"),
    email: emailField,
    password: passwordField,
  }),
};

const verifyOtpSchema = {
  body: z.object({
    email: emailField,
    otp: otpField,
  }),
};

const resendOtpSchema = {
  body: z.object({
    email: emailField,
    action: z.enum(["account_verification", "password_reset"], {
      errorMap: () => ({
        message: "Action must be 'account_verification' or 'password_reset'",
      }),
    }),
  }),
};

const loginSchema = {
  body: z.object({
    email: emailField,
    password: z.string({ required_error: "Password is required" }).min(1, "Password is required"),
  }),
};

const forgotPasswordSchema = {
  body: z.object({
    email: emailField,
  }),
};

const resetPasswordSchema = {
  body: z.object({
    email: emailField,
    otp: otpField,
    newPassword: passwordField,
  }),
};

module.exports = {
  registerSchema,
  verifyOtpSchema,
  resendOtpSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
};
