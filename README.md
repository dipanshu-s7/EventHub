# EventHub

EventHub is a full-stack, multi-organizer event discovery, multi-tier ticketing, and QR check-in platform built with Node.js, Express, MongoDB, and React.

**Live Application:** https://event-hub-orcin-one.vercel.app  
**API Health Endpoint:** https://eventhub-api-4nvm.onrender.com/api/health

---

## Quick Demo Access

Visit **[/login](https://event-hub-orcin-one.vercel.app/login)** and use the **Quick Demo Access** buttons to explore every role in one click:

| Role | Email | Password | What You Can Explore |
|---|---|---|---|
| **Attendee** | `attendee@eventhub.com` | `Attendee@1234` | Browse events & organizers, follow hosts, book free/Razorpay Test Mode tickets, view & download QR passes |
| **Organizer** | `organizer@eventhub.com` | `Organizer@1234` | Organizer Studio analytics charts, create/edit multi-tier events with Cloudinary banners, live QR & manual attendee check-in |
| **Admin** | `admin@eventhub.com` | `Admin@1234` | Platform GTV & category analytics, approve/reject organizer applications, moderate platform events |

*(Demo accounts are protected against password resets and revocation so the live sandbox remains usable for all visitors.)*

---

## Key Features

- **Role-Based Access Control & Hardened Auth:** Guest, Attendee (`user`), Approved Organizer (`organizer`), and Admin (`admin`) roles with JWT authentication, `crypto.randomInt` + SHA-256 hashed 6-digit OTP email verification (5-minute expiry, 5-attempt cap, 1/min resend rate limiting), and password recovery.
- **Public Organizers Directory & Profiles:** Anyone can browse and search all verified hosts at `/organizers` (including newly approved organizers with 0 events), sort by followers, upcoming events, or newest hosts, follow/unfollow organizers inline, and visit dedicated public profiles (`/organizers/:slug`).
- **Organizer Onboarding & Admin Review Queue:** Attendees apply to host events with a custom Cloudinary organization logo and social links. Admins review pending applications with 1-click approval or rejection with custom reviewer feedback emailed automatically.
- **Multi-Tier Event Discovery & Management:** Organizers create, edit, publish, unpublish, or cancel in-person and online events with Cloudinary cover banners and dynamic free/paid ticket tiers (with sold-seat capacity protection and confirmed-order delete guards). Attendees discover events via debounced search, category pills, format/price filters, sorting, and pagination.
- **Atomic Seat Reservation & Razorpay Test-Mode Checkout:** Server-calculated pricing with atomic MongoDB seat locking (`$elemMatch` + `$gte` + `$inc`) prevents overbooking under concurrent requests. Free tiers confirm instantly; paid tiers reserve seats for 10 minutes via Razorpay Checkout with `crypto.timingSafeEqual` HMAC-SHA256 verification, raw-body webhook support (`payment.captured` / `payment.failed`), instant modal-dismiss hold release (`cancel-hold`), and an automated 2-minute `node-cron` cleanup job for expired holds.
- **Digital QR Tickets & Check-In Desk:** Every confirmed seat generates a unique `EH-XXXXXXXX` code and HMAC-signed `qrToken` delivered inline as PNG QR codes in confirmation emails and viewable in **My Tickets** (with QR download, print pass, and unlocked online meeting links). Organizers check in attendees via manual code lookup or live camera QR scanning (`html5-qrcode`) with atomic duplicate-scan protection (`409 Conflict` + original check-in timestamp).
- **Interactive Analytics Dashboards:** MongoDB aggregation pipelines power Recharts dashboards for **Organizer Studio** (revenue, tickets sold, check-in rate, 7–90 day sales trend, per-event tier revenue & attendance gauge) and **Admin Panel** (Gross Ticket Volume, user/organizer/event KPIs, daily transaction trend, category supply, and recent orders).

---

## Tech Stack

- **Backend (`server/`):** Node.js, Express, MongoDB & Mongoose, Zod, bcryptjs, JWT, Helmet, express-rate-limit, Razorpay SDK, Cloudinary, Multer, Nodemailer, `qrcode`, `node-cron`.
- **Frontend (`client/`):** React 18, Vite, React Router v6, Tailwind CSS, Axios, `lucide-react`, `react-hot-toast`, `qrcode.react`, `html5-qrcode`, Recharts.
- **Deployment:** Render (Backend API) + Vercel (Frontend SPA with `client/vercel.json` rewrites) + MongoDB Atlas.

---

## Architecture Overview

```text
server/src/
├── config/       # Env validation (Zod), MongoDB, Cloudinary, Razorpay, demo safeguards
├── models/       # User, OTP, Event, Order, Ticket, Follow
├── validators/   # Zod request validation schemas
├── middleware/   # JWT auth & role guards, Zod validate, Multer upload, rate limiters, error handler
├── services/     # Business logic, atomic seat locks, QR signing, email templates, MongoDB aggregations
├── controllers/  # Thin HTTP request handlers
├── routes/       # /api/auth, /api/organizers, /api/events, /api/orders, /api/tickets, /api/analytics, /api/admin
├── jobs/         # Automated 2-minute expired seat-hold cleanup job
└── seed/         # Idempotent development seed script

client/src/
├── api/          # Axios client (VITE_API_URL) + domain API modules
├── context/      # AuthContext (/api/auth/me session hydration)
├── components/   # Layout, routing guards, event discovery, QR modal, Recharts charts
└── pages/        # Public, Auth, Attendee, Organizer Studio, and Admin Panel views
```

---

## Local Development Setup

### 1. Install Dependencies
```bash
npm install --prefix server
npm install --prefix client
```

### 2. Configure Environment Variables
Copy the example templates and populate your credentials:

- `server/.env` (from `server/.env.example`):
  ```env
  PORT=5000
  NODE_ENV=development
  MONGO_URI=mongodb://localhost:27017/eventhub_v2
  CLIENT_URL=http://localhost:5173
  JWT_SECRET=replace_with_strong_secret
  JWT_EXPIRES_IN=7d

  EMAIL_USER=your_email@gmail.com
  EMAIL_PASS=your_gmail_app_password

  CLOUDINARY_CLOUD_NAME=your_cloud_name
  CLOUDINARY_API_KEY=your_api_key
  CLOUDINARY_API_SECRET=your_api_secret

  RAZORPAY_KEY_ID=rzp_test_xxxxxxxx
  RAZORPAY_KEY_SECRET=your_razorpay_test_secret
  RAZORPAY_WEBHOOK_SECRET=your_webhook_secret

  TICKET_SIGNING_SECRET=replace_with_ticket_hmac_secret
  ```
- `client/.env` (from `client/.env.example`):
  ```env
  VITE_API_URL=http://localhost:5000/api
  ```

### 3. Seed Sample Data
```bash
npm run seed --prefix server
```

### 4. Run Locally
```bash
npm run dev:server
npm run dev:client
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000` (health check at `GET /api/health`)

### 5. Production Build
```bash
npm run build --prefix client
```
