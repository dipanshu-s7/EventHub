const mongoose = require("mongoose");

const ticketTierSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 60,
  },
  description: {
    type: String,
    trim: true,
    maxlength: 250,
    default: "",
  },
  price: {
    type: Number,
    required: true,
    min: 0,
  },
  capacity: {
    type: Number,
    required: true,
    min: 1,
  },
  availableSeats: {
    type: Number,
    required: true,
    min: 0,
  },
  maxPerOrder: {
    type: Number,
    default: 5,
    min: 1,
    max: 10,
  },
});

const eventSchema = new mongoose.Schema(
  {
    organizerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    slug: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      maxlength: 5000,
    },
    category: {
      type: String,
      required: true,
      enum: [
        "Technology",
        "Music",
        "Business",
        "Workshop",
        "Sports",
        "Arts",
        "Community",
        "Other",
      ],
    },
    tags: [{ type: String, trim: true, lowercase: true }],
    bannerUrl: { type: String, default: "" },
    bannerPublicId: { type: String, default: "" },
    venueType: {
      type: String,
      enum: ["in_person", "online"],
      required: true,
    },
    location: {
      venueName: { type: String, trim: true, default: "" },
      address: { type: String, trim: true, default: "" },
      city: { type: String, trim: true, default: "" },
    },
    meetingLink: { type: String, trim: true, default: "" },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    status: {
      type: String,
      enum: ["draft", "published", "cancelled"],
      default: "draft",
    },
    ticketTiers: {
      type: [ticketTierSchema],
      validate: [
        (arr) => Array.isArray(arr) && arr.length >= 1,
        "At least one ticket tier is required",
      ],
    },
    minPrice: { type: Number, default: 0 },
    totalCapacity: { type: Number, default: 0 },
    isFeatured: { type: Boolean, default: false },
  },
  { timestamps: true }
);

eventSchema.index({ slug: 1 }, { unique: true });
eventSchema.index({ status: 1, startDate: 1 });
eventSchema.index({ category: 1, status: 1, startDate: 1 });
eventSchema.index({ organizerId: 1, createdAt: -1 });
eventSchema.index({
  title: "text",
  description: "text",
  "location.city": "text",
  tags: "text",
});

eventSchema.pre("save", function computeAggregates(next) {
  if (Array.isArray(this.ticketTiers) && this.ticketTiers.length > 0) {
    this.minPrice = Math.min(...this.ticketTiers.map((tier) => tier.price));
    this.totalCapacity = this.ticketTiers.reduce((sum, tier) => sum + tier.capacity, 0);
  }
  return next();
});

module.exports = mongoose.model("Event", eventSchema);
