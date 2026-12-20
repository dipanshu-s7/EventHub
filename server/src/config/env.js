const path = require("path");
const dotenv = require("dotenv");
const { z } = require("zod");

dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const emptyToUndefined = (schema) =>
  z.preprocess((val) => (typeof val === "string" && val.trim() === "" ? undefined : val), schema);

const envSchema = z.object({
  NODE_ENV: emptyToUndefined(
    z.enum(["development", "test", "production"]).default("development")
  ),
  PORT: emptyToUndefined(z.coerce.number().int().positive().default(5000)),
  MONGO_URI: z.string().trim().min(1, "MONGO_URI is required"),
  CLIENT_URL: emptyToUndefined(
    z.string().url("CLIENT_URL must be a valid URL").default("http://localhost:5173")
  ),
  JWT_SECRET: z.string().trim().min(16, "JWT_SECRET must be at least 16 characters long"),
  JWT_EXPIRES_IN: emptyToUndefined(z.string().min(1).default("7d")),

  // Email (optional in local development; falls back to console preview if omitted)
  EMAIL_HOST: z.string().optional().default(""),
  EMAIL_PORT: emptyToUndefined(z.coerce.number().int().positive().optional()),
  EMAIL_USER: z.string().optional().default(""),
  EMAIL_PASS: z.string().optional().default(""),

  // Third-party integrations (Cloudinary media, Razorpay payments, QR signing)
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(""),
  CLOUDINARY_API_KEY: z.string().optional().default(""),
  CLOUDINARY_API_SECRET: z.string().optional().default(""),

  RAZORPAY_KEY_ID: z.string().optional().default(""),
  RAZORPAY_KEY_SECRET: z.string().optional().default(""),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional().default(""),

  TICKET_SIGNING_SECRET: z.string().optional().default(""),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid or missing environment variables:");
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join(".")}: ${issue.message}`);
  }
  console.error("Populate the required variables in server/.env (see server/.env.example).");
  process.exit(1);
}

module.exports = parsed.data;
