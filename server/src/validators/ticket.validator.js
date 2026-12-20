const { z } = require("zod");

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const emptyToUndefined = (schema) =>
  z.preprocess((val) => (typeof val === "string" && val.trim() === "" ? undefined : val), schema);

const myTicketsQuerySchema = {
  query: z.object({
    upcoming: emptyToUndefined(z.enum(["true", "false"]).optional()),
  }),
};

const ticketIdParamSchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid ticket ID"),
  }),
};

const eventAttendeesSchema = {
  params: z.object({
    eventId: z.string().regex(objectIdRegex, "Invalid event ID"),
  }),
  query: z.object({
    search: z.string().trim().max(120).optional().default(""),
    status: emptyToUndefined(z.enum(["all", "valid", "checked_in", "cancelled"]).default("all")),
    tierId: emptyToUndefined(z.string().regex(objectIdRegex, "Invalid tier ID").optional()),
  }),
};

const checkInSchema = {
  body: z
    .object({
      eventId: z
        .string({ required_error: "Event ID is required" })
        .regex(objectIdRegex, "Invalid event ID"),
      ticketCode: z.string().trim().max(40).optional().default(""),
      qrToken: z.string().trim().max(2000).optional().default(""),
    })
    .refine((data) => Boolean(data.ticketCode || data.qrToken), {
      message: "Provide either a ticketCode or a scanned qrToken",
      path: ["ticketCode"],
    }),
};

module.exports = {
  myTicketsQuerySchema,
  ticketIdParamSchema,
  eventAttendeesSchema,
  checkInSchema,
};
