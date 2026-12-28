const DEMO_ACCOUNT_EMAILS = new Set([
  "attendee@eventhub.com",
  "organizer@eventhub.com",
  "admin@eventhub.com",
]);

const DEMO_ORGANIZER_EMAIL = "organizer@eventhub.com";

const isDemoAccountEmail = (email) =>
  DEMO_ACCOUNT_EMAILS.has(String(email || "").trim().toLowerCase());

module.exports = {
  DEMO_ACCOUNT_EMAILS,
  DEMO_ORGANIZER_EMAIL,
  isDemoAccountEmail,
};
