# EventHub v2 — MongoDB & Mongoose Schema Specification

All schemas use `{ timestamps: true }` unless noted otherwise.

---

## 1. `User` (`server/src/models/User.js`)

```js
{
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false }, // bcryptjs hash
  avatarUrl: { type: String, default: "" },
  role: { type: String, enum: ["user", "organizer", "admin"], default: "user" },
  isVerified: { type: Boolean, default: false },

  // Organizer onboarding & public profile
  organizerStatus: {
    type: String,
    enum: ["none", "pending", "approved", "rejected"],
    default: "none"
  },
  organizerProfile: {
    orgName: { type: String, trim: true, maxlength: 100 },
    slug: { type: String, trim: true, lowercase: true, sparse: true, unique: true },
    bio: { type: String, trim: true, maxlength: 600 },
    logoUrl: { type: String, default: "" },
    website: { type: String, trim: true, default: "" },
    socials: {
      twitter: { type: String, default: "" },
      instagram: { type: String, default: "" },
      linkedin: { type: String, default: "" }
    },
    appliedAt: { type: Date },
    reviewedAt: { type: Date },
    rejectionReason: { type: String, default: "" }
  }
}
```
**Indexes:**
- `{ email: 1 }` (unique)
- `{ "organizerProfile.slug": 1 }` (unique, sparse)
- `{ organizerStatus: 1, "organizerProfile.appliedAt": -1 }` (for Admin approval queue)

---

## 2. `OTP` (`server/src/models/OTP.js`)

```js
{
  email: { type: String, required: true, lowercase: true, trim: true },
  otpHash: { type: String, required: true }, // SHA-256 hash of 6-digit crypto.randomInt code
  action: {
    type: String,
    enum: ["account_verification", "password_reset"],
    required: true
  },
  attempts: { type: Number, default: 0, max: 5 },
  expiresAt: { type: Date, required: true } // Explicit check in code + TTL index
}
```
**Indexes:**
- `{ expiresAt: 1 }` with `{ expireAfterSeconds: 0 }` (TTL index)
- `{ email: 1, action: 1 }`
- **Rule:** Always check `otpDoc.expiresAt > new Date()` in code (do not rely solely on MongoDB's asynchronous TTL sweep).

---

## 3. `Event` (`server/src/models/Event.js`)

```js
const ticketTierSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 60 }, // e.g., Early Bird, VIP
  description: { type: String, trim: true, maxlength: 250, default: "" },
  price: { type: Number, required: true, min: 0 }, // 0 = Free ticket (in INR)
  capacity: { type: Number, required: true, min: 1 },
  availableSeats: { type: Number, required: true, min: 0 },
  maxPerOrder: { type: Number, default: 5, min: 1, max: 10 }
});

{
  organizerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  title: { type: String, required: true, trim: true, maxlength: 140 },
  slug: { type: String, required: true, unique: true, lowercase: true },
  description: { type: String, required: true, maxlength: 5000 },
  category: {
    type: String,
    required: true,
    enum: ["Technology", "Music", "Business", "Workshop", "Sports", "Arts", "Community", "Other"]
  },
  tags: [{ type: String, trim: true, lowercase: true }],
  bannerUrl: { type: String, default: "" },
  bannerPublicId: { type: String, default: "" }, // Cloudinary public_id for cleanup
  venueType: { type: String, enum: ["in_person", "online"], required: true },
  location: {
    venueName: { type: String, trim: true, default: "" },
    address: { type: String, trim: true, default: "" },
    city: { type: String, trim: true, default: "" }
  },
  meetingLink: { type: String, trim: true, default: "" }, // Shown to ticket holders if online
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  status: {
    type: String,
    enum: ["draft", "published", "cancelled"],
    default: "draft"
  },
  ticketTiers: {
    type: [ticketTierSchema],
    validate: [arr => arr.length >= 1, "At least one ticket tier is required"]
  },
  minPrice: { type: Number, default: 0 }, // Precomputed on save for fast filtering/sorting
  totalCapacity: { type: Number, default: 0 },
  isFeatured: { type: Boolean, default: false }
}
```
**Indexes:**
- `{ status: 1, startDate: 1 }` (discovery listing)
- `{ category: 1, status: 1, startDate: 1 }`
- `{ organizerId: 1, createdAt: -1 }`
- `{ title: "text", description: "text", "location.city": "text", tags: "text" }` (full-text search)

---

## 4. `Order` (`server/src/models/Order.js`)

```js
{
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true },
  organizerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }, // Denormalized for fast analytics
  tierId: { type: mongoose.Schema.Types.ObjectId, required: true },
  tierName: { type: String, required: true }, // Snapshot at purchase time
  quantity: { type: Number, required: true, min: 1, max: 10 },
  unitPrice: { type: Number, required: true, min: 0 },
  totalAmount: { type: Number, required: true, min: 0 },
  currency: { type: String, default: "INR" },
  status: {
    type: String,
    enum: ["pending", "confirmed", "cancelled", "expired", "failed"],
    default: "pending"
  },
  paymentProvider: { type: String, enum: ["razorpay", "free"], required: true },
  razorpayOrderId: { type: String, sparse: true, unique: true },
  razorpayPaymentId: { type: String, sparse: true },
  razorpaySignature: { type: String },
  holdExpiresAt: { type: Date }, // Set to now + 10 mins for pending Razorpay orders
  paidAt: { type: Date }
}
```
**Indexes:**
- `{ userId: 1, createdAt: -1 }`
- `{ eventId: 1, status: 1 }`
- `{ organizerId: 1, status: 1, paidAt: -1 }` (organizer analytics aggregation)
- `{ status: 1, holdExpiresAt: 1 }` (cron job for expired holds)

---

## 5. `Ticket` (`server/src/models/Ticket.js`)

```js
{
  orderId: { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true },
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true },
  tierId: { type: mongoose.Schema.Types.ObjectId, required: true },
  tierName: { type: String, required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  attendeeName: { type: String, required: true },
  attendeeEmail: { type: String, required: true },
  ticketCode: { type: String, required: true, unique: true }, // e.g., "EH-9A4F2C1B"
  qrToken: { type: String, required: true }, // Signed payload verified on check-in
  status: {
    type: String,
    enum: ["valid", "checked_in", "cancelled"],
    default: "valid"
  },
  checkedInAt: { type: Date },
  checkedInBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" }
}
```
**Indexes:**
- `{ ticketCode: 1 }` (unique)
- `{ userId: 1, createdAt: -1 }`
- `{ eventId: 1, status: 1 }` (attendee list & check-in stats)
- `{ orderId: 1 }`

---

## 6. `Follow` (`server/src/models/Follow.js`)

```js
{
  followerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  organizerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }
}
```
**Indexes:**
- `{ followerId: 1, organizerId: 1 }` (unique compound index)
- `{ organizerId: 1 }` (follower count lookup)

---

## 7. Atomic Concurrency Patterns (Mandatory)

### Reserve Seats (Checkout Start)
```js
const event = await Event.findOneAndUpdate(
  {
    _id: eventId,
    status: "published",
    ticketTiers: {
      $elemMatch: { _id: tierId, availableSeats: { $gte: quantity } }
    }
  },
  { $inc: { "ticketTiers.$.availableSeats": -quantity } },
  { new: true }
);
```

### Release Seats (Expired Hold / Failed Payment)
```js
const expiredOrder = await Order.findOneAndUpdate(
  { _id: order._id, status: "pending" },
  { $set: { status: "expired" } },
  { new: true }
);
if (expiredOrder) {
  await Event.updateOne(
    { _id: expiredOrder.eventId, "ticketTiers._id": expiredOrder.tierId },
    { $inc: { "ticketTiers.$.availableSeats": expiredOrder.quantity } }
  );
}
```
