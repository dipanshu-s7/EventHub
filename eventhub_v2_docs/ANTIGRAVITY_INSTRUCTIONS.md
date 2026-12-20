# Antigravity Workspace Instructions — EventHub v2 Rebuild

> **How to use this file:** Place this entire folder (`eventhub_v2_docs/`) in your repository root and reference `@eventhub_v2_docs/ANTIGRAVITY_INSTRUCTIONS.md` when starting your Antigravity session.

## Mission
We are doing a **clean rebuild** of EventHub into **EventHub v2**: a multi-organizer event discovery, multi-tier ticketing, and registration platform with Admin-approved organizers, Razorpay Test Mode payments, atomic seat locking, QR digital tickets with check-in, public organizer profiles, and Recharts analytics.

Read these spec files in order before writing code:
1. `01_PROJECT_OVERVIEW_AND_ARCHITECTURE.md`
2. `02_DATABASE_SCHEMA.md`
3. `03_API_CONTRACT.md`
4. `04_FRONTEND_ARCHITECTURE.md`
5. `05_PHASED_BUILD_ROADMAP.md`

---

## Non-Negotiable Engineering Rules
1. **Follow the Phased Roadmap strictly:** Implement one phase at a time. After completing a phase, summarize what was built, list files changed, and provide exact verification steps before moving to the next phase.
2. **Keep Layers Clean:** Backend must follow `routes -> validators (Zod) -> controllers -> services -> models`. Never put business logic or raw Mongoose queries directly inside route files.
3. **Never Trust Client Prices or Roles:**
   - Ticket prices and order totals must ALWAYS be calculated on the server from MongoDB `Event.ticketTiers`.
   - Public registration must ALWAYS force `role: "user"` and `organizerStatus: "none"`.
4. **Concurrency Safety is Mandatory:**
   - Seat reservations MUST use atomic `Event.findOneAndUpdate` with `$elemMatch` + `$gte` + `$inc`. Never do read-then-save for seats.
   - Hold expiration and payment verification MUST use conditional atomic state transitions (`status: "pending"` -> `"confirmed"` or `"expired"`) so they can never double-restore or double-confirm.
5. **Security Standards:**
   - Use `crypto.randomInt` + SHA-256 hashing for OTPs (never `Math.random`).
   - Verify Razorpay payment signatures and webhooks using `crypto.createHmac("sha256", ...)` and `crypto.timingSafeEqual`.
   - Mount `/api/orders/webhook` with `express.raw({ type: "application/json" })` BEFORE `express.json()`.
   - Escape all dynamic values in Nodemailer HTML templates.
   - Use `import.meta.env.VITE_API_URL` in the frontend Axios client (never hardcode localhost).
6. **Secrets Safety:** Never overwrite or commit `.env`. Only maintain `.env.example` with placeholder variable names.
7. **UI Quality:** Use Tailwind CSS, `react-hot-toast`, clean modals, and skeleton loaders. Never use native `window.alert()` or `window.confirm()`.

---

## Required Environment Variables (`.env.example`)

### Server (`server/.env`)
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

### Client (`client/.env`)
```env
VITE_API_URL=http://localhost:5000/api
```

---

## Starter Prompt to Paste into Antigravity
> "Read all 6 files in `eventhub_v2_docs/` thoroughly. We are executing a clean rebuild of EventHub into EventHub v2 following `05_PHASED_BUILD_ROADMAP.md` and `ANTIGRAVITY_INSTRUCTIONS.md`. Start with **Phase 1: Foundation, Auth & Seed Setup** only. First propose the exact file tree you will create/replace for Phase 1, then implement it cleanly and tell me how to test it."
