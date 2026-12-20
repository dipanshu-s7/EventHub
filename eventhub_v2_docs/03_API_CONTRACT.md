# EventHub v2 — REST API Contract

**Base URL:** `/api`
**Response Envelope:**
- Success: `{ "success": true, "data": { ... }, "message": "..." }`
- Paginated List: `{ "success": true, "data": [...], "pagination": { "page": 1, "limit": 12, "total": 45, "totalPages": 4 } }`
- Error: `{ "success": false, "message": "Human-readable error", "errors": [...] }`

---

## 1. Auth (`/api/auth`)

| Method | Endpoint | Access | Request Body / Params | Behavior |
|---|---|---|---|---|
| POST | `/auth/register` | Public | `{ name, email, password }` | Creates unverified `user`, hashes password, sends 6-digit OTP email. |
| POST | `/auth/verify-otp` | Public | `{ email, otp }` | Verifies account OTP, sets `isVerified: true`, returns `{ user, token }`. |
| POST | `/auth/resend-otp` | Public | `{ email, action }` | Rate-limited (1/min). Replaces OTP and resends email. |
| POST | `/auth/login` | Public | `{ email, password }` | Returns `{ user, token }`. If unverified, resends OTP and returns `{ needsVerification: true }`. |
| POST | `/auth/forgot-password` | Public | `{ email }` | Sends `password_reset` OTP (always returns generic success to avoid email enumeration). |
| POST | `/auth/reset-password` | Public | `{ email, otp, newPassword }` | Verifies OTP, updates password hash, deletes OTP. |
| GET | `/auth/me` | Authenticated | — | Returns fresh current user profile (role, organizerStatus, organizerProfile). |

---

## 2. Organizers & Public Profiles (`/api/organizers`)

| Method | Endpoint | Access | Request Body / Params | Behavior |
|---|---|---|---|---|
| POST | `/organizers/apply` | Authenticated (`user`) | `{ orgName, bio, website?, socials? }` + optional `logo` file | Sets `organizerStatus: "pending"`, generates unique `slug`, saves profile. |
| PUT | `/organizers/profile` | Organizer | `{ orgName?, bio?, website?, socials? }` + optional `logo` file | Updates organizer public profile details & Cloudinary logo. |
| GET | `/organizers/:slugOrId` | Public | Optional auth header | Returns public organizer profile, follower count, `isFollowing`, upcoming & past published events. |
| POST | `/organizers/:id/follow` | Authenticated | — | Toggles follow/unfollow on an approved organizer; returns `{ isFollowing, followerCount }`. |
| GET | `/organizers/me/following` | Authenticated | — | Lists organizers the current user follows. |

---

## 3. Events (`/api/events`)

| Method | Endpoint | Access | Request Body / Query | Behavior |
|---|---|---|---|---|
| GET | `/events` | Public | `?search=&category=&venueType=&price=free\|paid&dateFrom=&dateTo=&sort=date\|price_asc\|price_desc&page=1&limit=12` | Lists `published` upcoming events with organizer summary (`orgName`, `slug`, `logoUrl`). |
| GET | `/events/:slugOrId` | Public | — | Returns full event detail, ticket tiers with live `availableSeats`, and organizer summary. |
| GET | `/events/organizer/my` | Organizer | `?status=all\|draft\|published\|cancelled` | Lists all events owned by the logged-in organizer. |
| POST | `/events` | Organizer | Multipart/JSON: event fields + `ticketTiers[]` + optional `banner` file | Creates event (initializes `availableSeats = capacity`, computes `minPrice`). |
| PUT | `/events/:id` | Organizer (owner) | Whitelisted updatable fields + optional `banner` file | Updates own event; prevents reducing tier capacity below already-sold seats. |
| PATCH | `/events/:id/status` | Organizer (owner) | `{ status: "draft" \| "published" \| "cancelled" }` | Publishes, unpublishes, or cancels event. |
| DELETE | `/events/:id` | Organizer (owner) | — | Allowed only if event has **0 confirmed orders**; otherwise instruct to cancel instead. |

---

## 4. Orders & Razorpay Payments (`/api/orders`)

| Method | Endpoint | Access | Request Body | Behavior |
|---|---|---|---|---|
| POST | `/orders` | Authenticated | `{ eventId, tierId, quantity }` | Atomically reserves seats. If free: confirms immediately & generates tickets. If paid: creates pending order (10-min hold) + Razorpay order, returns `{ order, razorpay: { orderId, amount, currency, keyId } }`. |
| POST | `/orders/verify` | Authenticated | `{ orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature }` | Verifies HMAC-SHA256 signature, confirms order (idempotent), generates `Ticket` docs, emails tickets. |
| POST | `/orders/webhook` | Public (Razorpay) | Raw JSON + `x-razorpay-signature` header | Verifies webhook signature; handles `payment.captured` and `payment.failed`. |
| POST | `/orders/:id/cancel-hold` | Authenticated (owner) | — | Cancels a `pending` order if user closes Razorpay modal, immediately releasing held seats. |
| GET | `/orders/my` | Authenticated | — | Returns current user's order history with event summary. |

---

## 5. Tickets & Check-In (`/api/tickets`)

| Method | Endpoint | Access | Request Body / Query | Behavior |
|---|---|---|---|---|
| GET | `/tickets/my` | Authenticated | `?upcoming=true\|false` | Lists user's tickets with `ticketCode`, `qrToken`, `status`, and event details (including `meetingLink` for online events). |
| GET | `/tickets/:id` | Authenticated (owner) | — | Single ticket detail for QR modal/download. |
| GET | `/tickets/event/:eventId/attendees` | Organizer (owner) | `?search=&status=all\|valid\|checked_in&tierId=` | Lists attendees/tickets for an organizer's event with check-in summary counts. |
| POST | `/tickets/check-in` | Organizer (owner) | `{ eventId, ticketCode?, qrToken? }` | Verifies ownership & ticket validity; atomically marks `checked_in`. Returns attendee & tier info, or `409` if already checked in. |

---

## 6. Analytics (`/api/analytics`)

| Method | Endpoint | Access | Query | Behavior |
|---|---|---|---|---|
| GET | `/analytics/organizer/overview` | Organizer | `?days=30` | MongoDB aggregation across organizer's events: total revenue, tickets sold, total check-ins, daily sales time-series, and top events. |
| GET | `/analytics/organizer/events/:eventId` | Organizer (owner) | — | Per-event breakdown: revenue & tickets by tier, daily sales trend, capacity utilization %, check-in rate %. |
| GET | `/analytics/admin/overview` | Admin | `?days=30` | Platform-wide KPIs: total users, approved/pending organizers, published events, gross ticket volume (GTV), daily orders trend. |

---

## 7. Admin Moderation (`/api/admin`)

| Method | Endpoint | Access | Request Body / Query | Behavior |
|---|---|---|---|---|
| GET | `/admin/organizers` | Admin | `?status=pending\|approved\|rejected` | Lists organizer applications with user info & timestamps. |
| PATCH | `/admin/organizers/:userId/review` | Admin | `{ decision: "approved" \| "rejected", rejectionReason? }` | Updates `role` & `organizerStatus`, sends notification email to user. |
| GET | `/admin/events` | Admin | `?status=&search=&page=1` | Lists all events across all organizers for moderation. |
| PATCH | `/admin/events/:eventId/moderate` | Admin | `{ status: "draft" \| "cancelled", reason? }` | Unpublishes or cancels a policy-violating event. |
| GET | `/admin/users` | Admin | `?role=&search=&page=1` | Lists platform users for visibility. |
