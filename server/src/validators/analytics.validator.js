const { z } = require("zod");

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const emptyToUndefined = (schema) =>
  z.preprocess((val) => (typeof val === "string" && val.trim() === "" ? undefined : val), schema);

const overviewQuerySchema = {
  query: z.object({
    days: emptyToUndefined(z.coerce.number().int().min(7).max(90).default(30)),
  }),
};

const eventAnalyticsParamSchema = {
  params: z.object({
    eventId: z.string().regex(objectIdRegex, "Invalid event ID"),
  }),
};

module.exports = {
  overviewQuerySchema,
  eventAnalyticsParamSchema,
};
