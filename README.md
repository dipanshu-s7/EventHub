# EventHub

EventHub is a multi-organizer event discovery, multi-tier ticketing, and QR check-in platform built with Node.js, Express, MongoDB, and React.

---

## Key Features

- **Role-Based Access Control:** Guest, Attendee (`user`), Approved Organizer (`organizer`), and Admin (`admin`) roles with JWT authentication, crypto-secure hashed OTP email verification, and password recovery.
- **Organizer Onboarding & Public Profiles:** Any attendee can apply to become an organizer with a custom organization logo (Cloudinary). Admins review applications with 1-click approval or rejection feedback emails. Approved organizers get public profiles (`/organizers/:slug`) with follower counts and follow/unfollow toggling.
- **Multi-Tier Event Discovery & Management:** Organizers create, edit, publish, unpublish, or cancel in-person and online events with Cloudinary cover banners and dynamic free/paid ticket tiers. Attendees explore published events via debounced search, category pills, format/price filters, sorting, and pagination.
- **Atomic Seat Reservation & Razorpay Checkout:** Server-calculated pricing with atomic MongoDB seat locking (`$elemMatch` + `$gte` + `$inc`) prevents overbooking under concurrent traffic. Free tiers confirm immediately; paid tiers hold seats for 10 minutes via Razorpay Checkout with `crypto.timingSafeEqual` HMAC-SHA256 verification, webhook fallback, immediate modal-dismiss seat release (`cancel-hold`), and an automated 2-minute cron job to expire abandoned holds.
- **Digital QR Tickets & Check-In Desk:** Each confirmed seat receives a unique `EH-XXXXXXXX` code and HMAC-signed `qrToken` delivered inline in confirmation emails and accessible in **My Tickets** (with QR PNG download, printing, and unlocked online meeting links). Organizers check in attendees via manual code lookup or live camera QR scanning (`html5-qrcode`) with atomic duplicate-scan protection (`409 Conflict`).
- **Analytics Dashboards:** Interactive Recharts dashboards for organizers (revenue, tickets sold, check-in rate, 7–90 day sales trend, per-event tier breakdown & attendance gauge) and admins (platform GTV, user/organizer/event metrics, daily trend, and category supply).

---

## Tech Stack

- **Backend (`server/`):** Node.js, Express, MongoDB & Mongoose, Zod, bcryptjs, JWT, Helmet, express-rate-limit, Razorpay SDK, Cloudinary, Multer, Nodemailer, `qrcode`, `node-cron`.
- **Frontend (`client/`):** React 18, Vite, React Router v6, Tailwind CSS, Axios, `lucide-react`, `react-hot-toast`, `qrcode.react`, `html5-qrcode`, Recharts.

---

## Getting Started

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

### 3. Seed Development Data
```bash
npm run seed --prefix server
```
Creates baseline demo accounts and sample multi-tier events:
- **Admin:** `admin@eventhub.com` / `Admin@1234`
- **Organizer:** `organizer@eventhub.com` / `Organizer@1234`
- **Attendee:** `attendee@eventhub.com` / `Attendee@1234`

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
