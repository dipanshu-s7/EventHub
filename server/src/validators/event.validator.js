const { z } = require("zod");

const EVENT_CATEGORIES = [
  "Technology",
  "Music",
  "Business",
  "Workshop",
  "Sports",
  "Arts",
  "Community",
  "Other",
];

const parseJsonField = (val) => {
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (!trimmed) return undefined;
    try {
      return JSON.parse(trimmed);
    } catch {
      return val;
    }
  }
  return val;
};

const parseTagsField = (val) => {
  if (val === undefined || val === null || val === "") return [];
  if (Array.isArray(val)) return val;
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) return parsed;
      } catch {
        // fallback to comma split
      }
    }
    return trimmed
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
  }
  return val;
};

const optionalUrl = z
  .string()
  .trim()
  .max(400, "URL must not exceed 400 characters")
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
      } catch {
        return false;
      }
    },
    { message: "Please enter a valid http:// or https:// URL" }
  )
  .optional()
  .default("");

const ticketTierInputSchema = z.object({
  _id: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, "Invalid tier ID")
    .optional(),
  name: z
    .string({ required_error: "Tier name is required" })
    .trim()
    .min(1, "Tier name is required")
    .max(60, "Tier name must not exceed 60 characters"),
  description: z.string().trim().max(250, "Tier description max 250 chars").optional().default(""),
  price: z.coerce.number().min(0, "Tier price cannot be negative"),
  capacity: z.coerce.number().int("Capacity must be a whole number").min(1, "Capacity must be at least 1"),
  maxPerOrder: z.coerce
    .number()
    .int()
    .min(1, "Max per order must be at least 1")
    .max(10, "Max per order cannot exceed 10")
    .optional()
    .default(5),
});

const locationInputSchema = z
  .object({
    venueName: z.string().trim().max(140).optional().default(""),
    address: z.string().trim().max(300).optional().default(""),
    city: z.string().trim().max(100).optional().default(""),
  })
  .optional()
  .default({});

const eventBaseBodySchema = z.object({
  title: z
    .string({ required_error: "Event title is required" })
    .trim()
    .min(3, "Title must be at least 3 characters")
    .max(140, "Title must not exceed 140 characters"),
  description: z
    .string({ required_error: "Event description is required" })
    .trim()
    .min(20, "Description must be at least 20 characters")
    .max(5000, "Description must not exceed 5000 characters"),
  category: z.enum(EVENT_CATEGORIES, {
    errorMap: () => ({ message: "Please select a valid event category" }),
  }),
  tags: z.preprocess(
    parseTagsField,
    z.array(z.string().trim().toLowerCase().min(1).max(30)).max(10, "Maximum 10 tags allowed")
  ),
  venueType: z.enum(["in_person", "online"], {
    errorMap: () => ({ message: "Venue type must be 'in_person' or 'online'" }),
  }),
  location: z.preprocess(parseJsonField, locationInputSchema),
  meetingLink: optionalUrl,
  startDate: z.coerce.date({ invalid_type_error: "Valid start date is required" }),
  endDate: z.coerce.date({ invalid_type_error: "Valid end date is required" }),
  status: z.enum(["draft", "published"]).optional().default("draft"),
  ticketTiers: z.preprocess(
    parseJsonField,
    z
      .array(ticketTierInputSchema)
      .min(1, "At least one ticket tier is required")
      .max(10, "Maximum 10 ticket tiers allowed")
  ),
});

const validateVenueAndDates = (data, ctx) => {
  if (data.startDate && data.endDate && data.endDate <= data.startDate) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["endDate"],
      message: "End date & time must be after start date & time",
    });
  }

  if (data.venueType === "in_person") {
    if (!data.location?.venueName?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["location.venueName"],
        message: "Venue name is required for in-person events",
      });
    }
    if (!data.location?.city?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["location.city"],
        message: "City is required for in-person events",
      });
    }
  }
};

const createEventSchema = {
  body: eventBaseBodySchema.superRefine(validateVenueAndDates),
};

const updateEventSchema = {
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid event ID"),
  }),
  body: eventBaseBodySchema.partial().superRefine((data, ctx) => {
    if (data.startDate && data.endDate && data.endDate <= data.startDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endDate"],
        message: "End date & time must be after start date & time",
      });
    }
    if (data.venueType === "in_person" && data.location) {
      if (!data.location.venueName?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["location.venueName"],
          message: "Venue name is required for in-person events",
        });
      }
      if (!data.location.city?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["location.city"],
          message: "City is required for in-person events",
        });
      }
    }
  }),
};

const updateEventStatusSchema = {
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid event ID"),
  }),
  body: z.object({
    status: z.enum(["draft", "published", "cancelled"], {
      errorMap: () => ({ message: "Status must be 'draft', 'published', or 'cancelled'" }),
    }),
  }),
};

const eventIdParamSchema = {
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid event ID"),
  }),
};

const slugOrIdParamSchema = {
  params: z.object({
    slugOrId: z.string().trim().min(1, "Event identifier is required"),
  }),
};

const emptyToUndefined = (schema) =>
  z.preprocess((val) => (typeof val === "string" && val.trim() === "" ? undefined : val), schema);

const listPublicEventsQuerySchema = {
  query: z.object({
    search: z.string().trim().max(120).optional().default(""),
    category: emptyToUndefined(z.enum(EVENT_CATEGORIES).optional()),
    venueType: emptyToUndefined(z.enum(["in_person", "online"]).optional()),
    price: emptyToUndefined(z.enum(["free", "paid"]).optional()),
    dateFrom: emptyToUndefined(z.coerce.date().optional()),
    dateTo: emptyToUndefined(z.coerce.date().optional()),
    sort: emptyToUndefined(z.enum(["date", "price_asc", "price_desc"]).default("date")),
    page: emptyToUndefined(z.coerce.number().int().min(1).default(1)),
    limit: emptyToUndefined(z.coerce.number().int().min(1).max(48).default(12)),
  }),
};

const listMyEventsQuerySchema = {
  query: z.object({
    status: emptyToUndefined(z.enum(["all", "draft", "published", "cancelled"]).default("all")),
  }),
};

module.exports = {
  EVENT_CATEGORIES,
  createEventSchema,
  updateEventSchema,
  updateEventStatusSchema,
  eventIdParamSchema,
  slugOrIdParamSchema,
  listPublicEventsQuerySchema,
  listMyEventsQuerySchema,
};
