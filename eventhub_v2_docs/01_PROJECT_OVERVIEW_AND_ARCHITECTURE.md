# EventHub v2 — Product Overview & System Architecture

## 1. Product Vision
EventHub v2 is a **multi-organizer event discovery, ticketing, and registration platform** (clean rebuild of the legacy single-admin EventHub). Users browse events, buy multi-tier tickets (free or paid via Razorpay Test Mode), receive unique QR digital tickets, and follow their favorite organizers. Any attendee can apply to become an organizer; once approved by an Admin, they unlock an Organizer Studio to create/manage events, scan/check in attendees, and track sales analytics.

---

## 2. Role & Permission Matrix

| Capability | Guest | Attendee (`user`) | Approved Organizer (`organizer`) | Admin (`admin`) |
|---|:---:|:---:|:---:|:---:|
| Browse, search, filter events | Yes | Yes | Yes | Yes |
| View public organizer profiles | Yes | Yes | Yes | Yes |
| Register, verify email OTP, reset password | Yes | Yes | Yes | Yes |
| Buy / register for tickets (up to 5/order) | No | Yes | Yes | Yes |
| View My Tickets & QR codes | No | Yes | Yes | Yes |
| Follow / unfollow organizers | No | Yes | Yes | Yes |
| Apply to become an organizer | No | Yes | N/A | N/A |
| Create / edit / publish / cancel **own** events | No | No | Yes | No (moderates) |
| Manage ticket tiers & upload banners | No | No | Yes (own) | No |
| Check in attendees (QR / ticket code) | No | No | Yes (own events) | No |
| View event & sales analytics charts | No | No | Yes (own events) | Platform-wide |
| Approve / reject organizer applications | No | No | No | Yes |
| Moderate / unpublish any event | No | No | No | Yes |

### Organizer Onboarding State Machine
- All new accounts register with `role: "user"` and `organizerStatus: "none"`.
- Submitting an organizer application sets `organizerStatus: "pending"`.
- Admin approval sets `role: "organizer"` and `organizerStatus: "approved"`.
- Admin rejection sets `organizerStatus: "rejected"` (with optional `rejectionReason`; user may reapply after updating their details).
- Note: An approved `organizer` retains all attendee capabilities (can still buy tickets to other events).

---

## 3. Technology Stack

### Backend (`server/`)
- **Runtime & Framework:** Node.js + Express (`^4.18+`, CommonJS or ESM—pick ESM or CommonJS consistently; recommended: **CommonJS** to match existing repo familiarity, or ESM with `"type": "module"`).
- **Database:** MongoDB + Mongoose (`^8.x`).
- **Validation:** `zod` for all request body, query, and param validation.
- **Auth & Security:** `bcryptjs`, `jsonwebtoken`, `helmet`, `cors`, `express-rate-limit`, `crypto` (Node built-in for OTPs, HMAC-SHA256, and ticket signatures).
- **Payments:** `razorpay` official Node SDK (Test Mode).
- **Media Storage:** `cloudinary` + `multer` (memory storage) for event banners and organizer logos.
- **Email:** `nodemailer` (Gmail SMTP or configurable SMTP) for verification OTPs, password resets, organizer status emails, and order confirmation + QR ticket emails.
- **QR Generation:** `qrcode` (server-side Data URL / PNG buffer for emails; client can also render via `qrcode.react`).
- **Background Cleanup:** `node-cron` (lightweight in-process job every 2 minutes to expire stale pending seat holds).

### Frontend (`client/`)
- **Framework & Build:** React 18+ + Vite + React Router DOM v6.
- **Styling:** Tailwind CSS v3 + `lucide-react` (or `react-icons`).
- **HTTP & State:** `axios` (configured via `VITE_API_URL`) + React `AuthContext` + custom data-fetching hooks + `react-hot-toast` for feedback.
- **Charts:** `recharts` for organizer and admin analytics dashboards.
- **QR Rendering & Scanning:** `qrcode.react` (attendee ticket display) + `html5-qrcode` (optional camera scanner for organizer check-in, alongside manual code lookup).

---

## 4. Clean Backend Layered Architecture

Move away from fat controllers. Organize `server/src/` into strict layers:

```text
server/
├── .env.example
├── package.json
└── src/
    ├── server.js                 # Entry point, DB connect, cron start, HTTP listen
    ├── app.js                    # Express app, middleware, route mounting, error handler
    ├── config/
    │   ├── db.js                 # MongoDB connection
    │   ├── cloudinary.js         # Cloudinary config
    │   ├── razorpay.js           # Razorpay client instance
    │   └── env.js                # Startup env validation (fail fast if missing)
    ├── models/                   # Mongoose schemas (User, OTP, Event, Order, Ticket, Follow)
    ├── validators/               # Zod schemas per domain
    ├── middleware/
    │   ├── auth.js               # protect, requireRole(...roles)
    │   ├── validate.js           # Zod request validation wrapper
    │   ├── upload.js             # Multer memory upload + file type/size limits
    │   ├── rateLimiter.js        # Auth/OTP/payment rate limiters
    │   └── errorHandler.js       # Centralized AppError + global error middleware
    ├── services/                 # Pure business logic & DB transactions/atomic ops
    │   ├── auth.service.js
    │   ├── organizer.service.js
    │   ├── event.service.js
    │   ├── order.service.js      # Atomic seat lock, Razorpay order, verify, webhook
    │   ├── ticket.service.js     # QR generation, email dispatch, check-in
    │   ├── analytics.service.js  # MongoDB aggregation pipelines
    │   └── email.service.js      # Nodemailer templates (HTML-escaped)
    ├── controllers/              # Thin HTTP handlers calling services
    ├── routes/                   # Express routers mounting middleware + controllers
    ├── jobs/
    │   └── expireHolds.job.js    # Releases seats for expired pending orders
    └── seed/
        └── seed.js               # Safe dev seed (Admin, approved Organizer, Attendee, sample events)
```

---

## 5. Critical System Flows

### A. Atomic Seat Hold & Paid Checkout (Razorpay Test Mode)
1. **Initiate Order (`POST /api/orders`):**
   - Validate `eventId`, `tierId`, `quantity` (1–5).
   - Verify event is `published` and `startDate > now`.
   - **Atomic Seat Reservation:** Execute `Event.findOneAndUpdate({ _id: eventId, "ticketTiers._id": tierId, "ticketTiers.availableSeats": { $gte: quantity } }, { $inc: { "ticketTiers.$.availableSeats": -quantity } })`. If null -> return `409 Conflict` ("Not enough seats available").
   - Calculate `totalAmount = tier.price * quantity` strictly on the server.
   - **If `totalAmount === 0` (Free Tier):** Create `Order` with `status: "confirmed"`, `paymentProvider: "free"`, immediately generate `quantity` `Ticket` docs, email tickets, and return `201`.
   - **If `totalAmount > 0` (Paid Tier):**
     - Create Razorpay Order (`amount: totalAmount * 100` in paise, `currency: "INR"`, `receipt: orderId`).
     - Create `Order` with `status: "pending"`, `holdExpiresAt: now + 10 minutes`, `razorpayOrderId`.
     - Return Razorpay order payload + `keyId` to client.
2. **Payment Verification (`POST /api/orders/verify`):**
   - Client sends `orderId`, `razorpay_order_id`, `razorpay_payment_id`, `razorpay_signature`.
   - Server computes `expected = HMAC_SHA256(razorpay_order_id + "|" + razorpay_payment_id, RAZORPAY_KEY_SECRET)` and compares with `crypto.timingSafeEqual`.
   - Idempotency check: if order is already `confirmed`, return existing tickets without duplicating.
   - Atomically update `Order` from `pending` -> `confirmed`, store payment IDs, generate `quantity` `Ticket` docs with unique `ticketCode` + QR payload, and send confirmation email asynchronously.
3. **Webhook Fallback (`POST /api/orders/webhook`):**
   - Verifies `x-razorpay-signature` against raw request body using `RAZORPAY_WEBHOOK_SECRET`.
   - On `payment.captured`: confirms order & generates tickets if not already confirmed.
   - On `payment.failed`: marks order `failed` and atomically restores `availableSeats`.
4. **Expired Hold Cleanup (`expireHolds.job.js`):**
   - Runs every 2 minutes via `node-cron`.
   - Finds orders where `status: "pending"` and `holdExpiresAt < new Date()`.
   - Atomically transitions each order `pending` -> `expired` (using `findOneAndUpdate({ _id, status: "pending" }, { status: "expired" })` so it never races with a simultaneous payment confirmation), and if matched, restores `availableSeats` via `$inc: { "ticketTiers.$.availableSeats": quantity }`.

### B. Digital Tickets & Check-In
- Each ticket in a confirmed order gets a unique `ticketCode` (e.g., `EVT-8F3K2A9C`) and a signed `qrToken` (HMAC or JWT containing `ticketId`, `eventId`, `ticketCode`).
- On event day, the organizer scans the QR code (or enters `ticketCode`) in the Check-In panel (`POST /api/tickets/check-in`).
- Backend verifies: (1) caller is the event's organizer, (2) ticket belongs to that event, (3) ticket status is `valid`.
- Atomically updates `status: "valid"` -> `"checked_in"` and sets `checkedInAt` + `checkedInBy`. Duplicate scans return `409 Conflict` with the original check-in timestamp.

---

## 6. Security & Reliability Guardrails
- **Crypto-secure OTPs:** Use `crypto.randomInt(100000, 999999)` (never `Math.random`), hash OTPs before saving, enforce max 5 verification attempts, and rate-limit resend endpoints.
- **No Client-Trusted Prices or Roles:** Prices always come from MongoDB `Event.ticketTiers`; registration always forces `role: "user"`.
- **HTML Escaping in Emails:** Escape all user/event strings before injecting into Nodemailer HTML templates.
- **Environment Config:** Never hardcode `localhost:5000` in Axios; use `import.meta.env.VITE_API_URL`.
- **Health Check:** Expose `GET /api/health` returning DB connection status and uptime.
