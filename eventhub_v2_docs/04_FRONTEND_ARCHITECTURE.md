# EventHub v2 — Frontend Architecture & Page Specifications

## 1. Folder Structure (`client/src/`)

```text
client/src/
├── main.jsx
├── App.jsx
├── index.css
├── api/
│   ├── axios.js                  # Base URL from import.meta.env.VITE_API_URL + JWT interceptor
│   ├── auth.api.js
│   ├── events.api.js
│   ├── organizers.api.js
│   ├── orders.api.js
│   ├── tickets.api.js
│   ├── analytics.api.js
│   └── admin.api.js
├── context/
│   └── AuthContext.jsx           # user, token, login, register, verifyOtp, logout, refreshMe
├── components/
│   ├── layout/
│   │   ├── Navbar.jsx            # Role-aware nav (Explore, My Tickets, Organizer Studio, Admin)
│   │   ├── Footer.jsx
│   │   └── DashboardLayout.jsx   # Sidebar layout for Organizer Studio & Admin Panel
│   ├── routing/
│   │   ├── ProtectedRoute.jsx    # Requires authenticated user
│   │   └── RoleRoute.jsx         # Requires specific role(s)
│   ├── events/
│   │   ├── EventCard.jsx         # Banner, category badge, date, price ("Free" or "From ₹X"), organizer chip
│   │   ├── EventFilters.jsx      # Search input (debounced), category pills, venueType, price, sort
│   │   └── TierSelector.jsx      # Interactive multi-tier picker + quantity stepper (1–5) + order summary
│   ├── tickets/
│   │   └── TicketQRModal.jsx     # High-contrast QR code (qrcode.react), ticketCode, event details, print/download
│   └── charts/
│       ├── SalesTrendChart.jsx   # Recharts AreaChart/LineChart (revenue & tickets over time)
│       ├── TierBreakdownChart.jsx# Recharts BarChart/PieChart (sales per tier)
│       └── CheckInGauge.jsx      # Visual check-in progress bar / radial stat
└── pages/
    ├── public/
    │   ├── HomePage.jsx
    │   ├── EventDetailPage.jsx
    │   └── OrganizerProfilePage.jsx
    ├── auth/
    │   ├── LoginPage.jsx
    │   ├── RegisterPage.jsx
    │   └── ForgotPasswordPage.jsx
    ├── attendee/
    │   ├── MyTicketsPage.jsx
    │   ├── MyOrdersPage.jsx
    │   └── ApplyOrganizerPage.jsx
    ├── organizer/
    │   ├── OrganizerOverviewPage.jsx
    │   ├── OrganizerEventsPage.jsx
    │   ├── EventFormPage.jsx     # Shared Create & Edit Event + dynamic Ticket Tiers builder
    │   ├── EventManagePage.jsx   # Tabs: Analytics | Attendees & Check-In | Edit
    │   └── OrganizerSettingsPage.jsx
    └── admin/
        ├── AdminOverviewPage.jsx
        ├── AdminOrganizersPage.jsx
        └── AdminEventsPage.jsx
```

---

## 2. Route Map

### Public Routes
- `/` — `HomePage` (Hero + Search/Filter bar + Paginated Event Grid)
- `/events/:slugOrId` — `EventDetailPage` (Banner, description, organizer card, multi-tier selector & Razorpay checkout)
- `/organizers/:slugOrId` — `OrganizerProfilePage` (Org logo, bio, socials, Follow button + follower count, Upcoming & Past Events tabs)
- `/login`, `/register`, `/forgot-password`

### Authenticated Attendee Routes (`<ProtectedRoute>`)
- `/my-tickets` — `MyTicketsPage` (Upcoming vs. Past tickets; click any ticket to open `TicketQRModal`)
- `/my-orders` — `MyOrdersPage` (Order history, payment status, receipts)
- `/become-organizer` — `ApplyOrganizerPage` (Shows application form if `none`/`rejected`, or live status banner if `pending`, or redirects to `/organizer` if `approved`)

### Organizer Studio Routes (`<RoleRoute allowed={["organizer"]}>`)
- `/organizer` — `OrganizerOverviewPage` (KPI cards: Revenue, Tickets Sold, Check-Ins, Followers + Recharts `SalesTrendChart` + recent events)
- `/organizer/events` — `OrganizerEventsPage` (Filter by draft/published/cancelled, quick publish toggle, link to manage/edit)
- `/organizer/events/new` & `/organizer/events/:id/edit` — `EventFormPage` (Banner drag-drop preview, venue/online toggle, dynamic add/remove Ticket Tiers)
- `/organizer/events/:id/manage` — `EventManagePage`:
  - **Analytics Tab:** Tier sales chart, revenue over time, capacity & check-in rate.
  - **Attendees & Check-In Tab:** Searchable attendee table, manual ticket code input + QR camera scanner button, live check-in status badge.
- `/organizer/settings` — `OrganizerSettingsPage` (Edit org name, bio, logo, socials)

### Admin Panel Routes (`<RoleRoute allowed={["admin"]}>`)
- `/admin` — `AdminOverviewPage` (Platform KPIs + Recharts daily orders/GTV trend)
- `/admin/organizers` — `AdminOrganizersPage` (Pending/Approved/Rejected tabs, 1-click Approve, Reject with reason modal)
- `/admin/events` — `AdminEventsPage` (All events table with search + Unpublish/Cancel moderation action)

---

## 3. Razorpay Checkout UX Flow (Frontend)
1. Dynamically load `https://checkout.razorpay.com/v1/checkout.js` (or include script tag in `index.html`).
2. User selects a Tier + Quantity (1–5) on `EventDetailPage` and clicks **Book Now / Get Tickets**.
3. Call `POST /api/orders`:
   - If response has `order.paymentProvider === "free"` -> show toast "Tickets confirmed!" and navigate to `/my-tickets`.
   - If paid -> open `new window.Razorpay({ key, amount, currency, order_id, name: "EventHub", description: event.title, handler, modal: { ondismiss } }).open()`.
4. Inside `handler(response)`: call `POST /api/orders/verify` with Razorpay IDs + signature -> on success, toast + navigate to `/my-tickets`.
5. Inside `modal.ondismiss`: call `POST /api/orders/:id/cancel-hold` so the held seats are released immediately rather than waiting 10 minutes.

---

## 4. Visual & UX Guidelines
- Clean, modern SaaS/event aesthetic (inspired by Luma / Eventbrite): crisp typography, subtle card borders, clear visual hierarchy, high-contrast status pills (`Draft`, `Published`, `Sold Out`, `Checked In`, `Pending Approval`).
- Never use browser `alert()` or `confirm()`—use `react-hot-toast` and clean React confirmation modals.
- Show skeleton loaders on event grids and analytics charts, plus explicit empty states with CTAs.
