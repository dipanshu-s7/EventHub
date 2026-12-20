# EventHub v2 — Phased Implementation Roadmap

Build and verify **one phase at a time**. Do not jump ahead until the current phase's verification checklist passes.

---

## Phase 1: Foundation, Auth & Seed Setup
**Backend:**
- Initialize clean `server/src/` layered structure (`config`, `models`, `validators`, `middleware`, `services`, `controllers`, `routes`).
- Implement `env.js` validation, `db.js`, `errorHandler.js`, `validate.js` (Zod), `rateLimiter.js`, and `GET /api/health`.
- Implement `User` and `OTP` models + `auth.service.js` (bcrypt, crypto-random hashed OTPs, 5-min expiry, attempt cap, JWT, forgot/reset password) + `email.service.js` (Nodemailer with HTML escaping).
- Build `seed.js` creating 1 Admin, 1 Approved Organizer, 1 Attendee, and 2–3 sample multi-tier events.
**Frontend:**
- Initialize clean `client/src/` with `VITE_API_URL` Axios setup, `AuthContext`, `ProtectedRoute`, `RoleRoute`, `Navbar`, and `react-hot-toast`.
- Build `LoginPage`, `RegisterPage` (with OTP verification step), and `ForgotPasswordPage`.
**Verify:** Register -> verify OTP -> login -> refresh page -> `/auth/me` restores session -> forgot/reset password works.

---

## Phase 2: Organizer Onboarding, Public Profiles & Admin Approval
**Backend:**
- Configure Cloudinary + Multer upload middleware (`upload.js`).
- Implement `Follow` model, `organizer.service.js`, `/api/organizers/*` routes, and `/api/admin/organizers/*` routes.
- Send email notification when an organizer is approved or rejected.
**Frontend:**
- Build `ApplyOrganizerPage` (form + pending/rejected status views).
- Build `AdminOrganizersPage` (review queue with Approve / Reject-with-reason).
- Build `OrganizerProfilePage` (`/organizers/:slugOrId`) with Follow button and event tabs.
- Build `OrganizerSettingsPage` to update logo, bio, and socials.
**Verify:** Attendee applies -> Admin approves -> Attendee refreshes/re-enters and sees Organizer Studio -> Public organizer profile loads and Follow toggles cleanly.

---

## Phase 3: Multi-Tier Event CRUD & Discovery
**Backend:**
- Implement `Event` model (embedded `ticketTiers`, pre-save `minPrice` & `totalCapacity`, text/filter indexes).
- Implement `event.service.js` and `/api/events/*` (public search, category, venueType, price, date range, sorting, pagination; organizer create, update, publish/unpublish/cancel, delete guard).
- Add Admin event moderation (`/api/admin/events/*`).
**Frontend:**
- Build `EventFormPage` with Cloudinary banner upload and dynamic Ticket Tiers builder (add/edit/remove tiers, free or paid).
- Build `OrganizerEventsPage` and `AdminEventsPage`.
- Build `HomePage` (debounced search, filters, pagination) and `EventDetailPage` (read-only view + `TierSelector`).
**Verify:** Organizer creates multi-tier event with banner -> publishes -> appears on Home -> filters/search/pagination work -> Admin can unpublish if needed.

---

## Phase 4: Atomic Seat Hold & Razorpay Test-Mode Checkout
**Backend:**
- Implement `Order` and `Ticket` models + `razorpay.js` config.
- Implement `order.service.js`:
  - Atomic `$inc` seat lock on `POST /api/orders`.
  - Instant confirmation for free tiers.
  - Razorpay order creation for paid tiers + 10-min `holdExpiresAt`.
  - `POST /api/orders/verify` with `crypto.timingSafeEqual` HMAC-SHA256 verification and idempotency.
  - `POST /api/orders/webhook` (mounted with `express.raw({ type: "application/json" })` before JSON parser).
  - `POST /api/orders/:id/cancel-hold` to release seats immediately.
- Implement `jobs/expireHolds.job.js` (`node-cron` every 2 minutes).
**Frontend:**
- Wire `TierSelector` on `EventDetailPage` to Razorpay Checkout modal (test card/UPI).
- Handle payment success, modal dismiss (`cancel-hold`), and sold-out `409` errors cleanly.
- Build `MyOrdersPage`.
**Verify:** Free ticket confirms instantly -> Paid ticket opens Razorpay Test Mode -> valid payment confirms order & decrements tier seats -> dismissing modal restores seats immediately -> expired hold cron restores abandoned seats.

---

## Phase 5: Digital QR Tickets & Organizer Check-In
**Backend:**
- Implement `ticket.service.js`: generate unique `ticketCode` + HMAC-signed `qrToken` per seat purchased; generate QR PNG/DataURL and attach/embed in confirmation email.
- Implement `/api/tickets/my`, `/api/tickets/:id`, `/api/tickets/event/:eventId/attendees`, and `POST /api/tickets/check-in` (atomic `valid` -> `checked_in` with organizer ownership check).
**Frontend:**
- Build `MyTicketsPage` and `TicketQRModal` (`qrcode.react` + print/download).
- Build Attendees & Check-In tab inside `EventManagePage` (searchable list + manual code check-in + optional `html5-qrcode` camera scanner).
**Verify:** Buying 2 tickets generates 2 distinct QR codes -> Organizer checks in Ticket #1 -> succeeds -> re-scanning Ticket #1 returns `409 Already Checked In` with timestamp.

---

## Phase 6: Analytics Charts & Final Polish
**Backend:**
- Implement `analytics.service.js` using MongoDB Aggregation (`$match`, `$group`, `$sort`) for:
  - Organizer overview (revenue, tickets sold, check-in rate, 30-day sales trend).
  - Per-event analytics (revenue & quantity per tier, daily sales, check-in progress).
  - Admin platform overview (users, organizers, events, GTV, daily orders).
**Frontend:**
- Build `OrganizerOverviewPage`, Analytics tab in `EventManagePage`, and `AdminOverviewPage` using `Recharts`.
- Final pass: loading skeletons, empty states, responsive mobile checks, `.env.example` audit, and README update.
**Verify:** Charts accurately match database totals across multiple orders and tiers; zero console errors; clean production build (`npm run build`).
