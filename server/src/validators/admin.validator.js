const { z } = require("zod");

const listOrganizersQuerySchema = {
  query: z.object({
    status: z.enum(["pending", "approved", "rejected", "all"]).optional().default("pending"),
    search: z.string().trim().max(100).optional().default(""),
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(50).optional().default(20),
  }),
};

const reviewOrganizerSchema = {
  params: z.object({
    userId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid user ID"),
  }),
  body: z.object({
    decision: z.enum(["approved", "rejected"], {
      errorMap: () => ({ message: "Decision must be 'approved' or 'rejected'" }),
    }),
    rejectionReason: z
      .string()
      .trim()
      .max(500, "Rejection reason must not exceed 500 characters")
      .optional()
      .default(""),
  }),
};

const emptyToUndefined = (schema) =>
  z.preprocess((val) => (typeof val === "string" && val.trim() === "" ? undefined : val), schema);

const listEventsQuerySchema = {
  query: z.object({
    status: emptyToUndefined(z.enum(["all", "draft", "published", "cancelled"]).default("all")),
    search: z.string().trim().max(120).optional().default(""),
    page: emptyToUndefined(z.coerce.number().int().min(1).default(1)),
    limit: emptyToUndefined(z.coerce.number().int().min(1).max(50).default(20)),
  }),
};

const moderateEventSchema = {
  params: z.object({
    eventId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid event ID"),
  }),
  body: z.object({
    status: z.enum(["draft", "cancelled"], {
      errorMap: () => ({ message: "Moderation status must be 'draft' or 'cancelled'" }),
    }),
    reason: z
      .string()
      .trim()
      .max(500, "Moderation reason must not exceed 500 characters")
      .optional()
      .default(""),
  }),
};

const listUsersQuerySchema = {
  query: z.object({
    role: emptyToUndefined(z.enum(["all", "user", "organizer", "admin"]).default("all")),
    search: z.string().trim().max(120).optional().default(""),
    page: emptyToUndefined(z.coerce.number().int().min(1).default(1)),
    limit: emptyToUndefined(z.coerce.number().int().min(1).max(50).default(20)),
  }),
};

module.exports = {
  listOrganizersQuerySchema,
  reviewOrganizerSchema,
  listEventsQuerySchema,
  moderateEventSchema,
  listUsersQuerySchema,
};
