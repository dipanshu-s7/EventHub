const { z } = require("zod");

const optionalUrl = z
  .string()
  .trim()
  .max(300, "URL must not exceed 300 characters")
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

const socialsObjectSchema = z.object({
  twitter: optionalUrl,
  instagram: optionalUrl,
  linkedin: optionalUrl,
});

const parseSocials = (val) => {
  if (val === undefined || val === null || val === "") return undefined;
  if (typeof val === "string") {
    try {
      return JSON.parse(val);
    } catch {
      return val;
    }
  }
  return val;
};

const applyOrganizerSchema = {
  body: z.object({
    orgName: z
      .string({ required_error: "Organization name is required" })
      .trim()
      .min(2, "Organization name must be at least 2 characters")
      .max(100, "Organization name must not exceed 100 characters"),
    bio: z
      .string({ required_error: "Organization bio is required" })
      .trim()
      .min(10, "Bio must be at least 10 characters")
      .max(600, "Bio must not exceed 600 characters"),
    website: optionalUrl,
    socials: z.preprocess(parseSocials, socialsObjectSchema.optional()),
  }),
};

const updateOrganizerProfileSchema = {
  body: z.object({
    orgName: z
      .string()
      .trim()
      .min(2, "Organization name must be at least 2 characters")
      .max(100, "Organization name must not exceed 100 characters")
      .optional(),
    bio: z
      .string()
      .trim()
      .min(10, "Bio must be at least 10 characters")
      .max(600, "Bio must not exceed 600 characters")
      .optional(),
    website: optionalUrl.optional(),
    socials: z.preprocess(parseSocials, socialsObjectSchema.optional()),
  }),
};

const followOrganizerParamSchema = {
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid organizer ID"),
  }),
};

const slugOrIdParamSchema = {
  params: z.object({
    slugOrId: z.string().trim().min(1, "Organizer identifier is required"),
  }),
};

const emptyToUndefined = (schema) =>
  z.preprocess((val) => (typeof val === "string" && val.trim() === "" ? undefined : val), schema);

const listPublicOrganizersQuerySchema = {
  query: z.object({
    search: z.string().trim().max(120).optional().default(""),
    sort: emptyToUndefined(z.enum(["followers", "events", "newest"]).default("followers")),
    page: emptyToUndefined(z.coerce.number().int().min(1).default(1)),
    limit: emptyToUndefined(z.coerce.number().int().min(1).max(48).default(12)),
  }),
};

module.exports = {
  applyOrganizerSchema,
  updateOrganizerProfileSchema,
  followOrganizerParamSchema,
  slugOrIdParamSchema,
  listPublicOrganizersQuerySchema,
};
