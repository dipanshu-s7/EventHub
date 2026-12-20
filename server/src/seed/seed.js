const env = require("../config/env");
const { connectDB, disconnectDB } = require("../config/db");
const User = require("../models/User");
const Event = require("../models/Event");

const daysFromNow = (days, hour = 10) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, 0, 0, 0);
  return date;
};

const upsertSeedUser = async ({ email, password, ...rest }) => {
  let user = await User.findOne({ email }).select("+password");
  if (!user) {
    user = new User({ email, password, ...rest });
  } else {
    Object.assign(user, rest);
    user.password = password;
  }
  await user.save();
  return user;
};

const seed = async () => {
  if (env.NODE_ENV === "production") {
    console.error("Refusing to run dev seed script in production environment.");
    process.exit(1);
  }

  await connectDB();

  console.log("Seeding EventHub v2 baseline accounts...");

  const admin = await upsertSeedUser({
    name: "EventHub Admin",
    email: "admin@eventhub.com",
    password: "Admin@1234",
    role: "admin",
    isVerified: true,
    organizerStatus: "none",
  });

  const organizer = await upsertSeedUser({
    name: "Aarav Mehta",
    email: "organizer@eventhub.com",
    password: "Organizer@1234",
    role: "organizer",
    isVerified: true,
    organizerStatus: "approved",
    organizerProfile: {
      orgName: "NovaTech Collective",
      slug: "novatech-collective",
      bio: "Curating high-impact developer conferences, hands-on engineering workshops, and indie cultural nights across India.",
      logoUrl: "",
      website: "https://novatech.example.com",
      socials: {
        twitter: "https://twitter.com/novatech",
        instagram: "https://instagram.com/novatech",
        linkedin: "https://linkedin.com/company/novatech",
      },
      appliedAt: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000),
      reviewedAt: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000),
      rejectionReason: "",
    },
  });

  const attendee = await upsertSeedUser({
    name: "Priya Sharma",
    email: "attendee@eventhub.com",
    password: "Attendee@1234",
    role: "user",
    isVerified: true,
    organizerStatus: "none",
  });

  console.log("Seeding sample multi-tier events...");

  const sampleEvents = [
    {
      organizerId: organizer._id,
      title: "AI & Cloud Engineering Summit 2027",
      slug: "ai-cloud-engineering-summit-2027",
      description:
        "A full-day technical conference featuring live architecture deep dives, production LLM systems, Kubernetes scaling patterns, and networking lounges with engineering leaders.",
      category: "Technology",
      tags: ["ai", "cloud", "architecture", "devops"],
      bannerUrl: "",
      venueType: "in_person",
      location: {
        venueName: "Orion Convention Center",
        address: "100 Feet Road, Indiranagar",
        city: "Bengaluru",
      },
      startDate: daysFromNow(21, 9),
      endDate: daysFromNow(21, 18),
      status: "published",
      isFeatured: true,
      ticketTiers: [
        {
          name: "Early Bird",
          description: "Full conference access + digital swag pack",
          price: 499,
          capacity: 100,
          availableSeats: 100,
          maxPerOrder: 5,
        },
        {
          name: "Standard Pass",
          description: "All sessions, lunch buffet, and networking mixer",
          price: 999,
          capacity: 200,
          availableSeats: 200,
          maxPerOrder: 5,
        },
        {
          name: "VIP Backstage",
          description: "Front-row seating, speaker dinner, and workshop recordings",
          price: 2499,
          capacity: 30,
          availableSeats: 30,
          maxPerOrder: 3,
        },
      ],
    },
    {
      organizerId: organizer._id,
      title: "Full-Stack System Design Live Workshop",
      slug: "full-stack-system-design-live-workshop",
      description:
        "Interactive 3-hour online workshop covering atomic concurrency patterns, payment webhooks, JWT authentication hardening, and MongoDB aggregation pipelines.",
      category: "Workshop",
      tags: ["nodejs", "mongodb", "system-design", "online"],
      bannerUrl: "",
      venueType: "online",
      location: {
        venueName: "Live Stream",
        address: "",
        city: "Online",
      },
      meetingLink: "https://meet.example.com/novatech-system-design",
      startDate: daysFromNow(10, 18),
      endDate: daysFromNow(10, 21),
      status: "published",
      isFeatured: true,
      ticketTiers: [
        {
          name: "Community Free Pass",
          description: "Live stream access + Q&A participation",
          price: 0,
          capacity: 250,
          availableSeats: 250,
          maxPerOrder: 5,
        },
        {
          name: "Pro Workbook + Certificate",
          description: "Live access, architecture workbook, repo templates, and certificate",
          price: 399,
          capacity: 100,
          availableSeats: 100,
          maxPerOrder: 5,
        },
      ],
    },
    {
      organizerId: organizer._id,
      title: "Indie Acoustic Rooftop Sessions",
      slug: "indie-acoustic-rooftop-sessions",
      description:
        "An intimate evening under the stars featuring three emerging indie acoustic bands, artisan coffee bars, and curated vinyl listening corners.",
      category: "Music",
      tags: ["indie", "acoustic", "live-music", "rooftop"],
      bannerUrl: "",
      venueType: "in_person",
      location: {
        venueName: "Skyline Terrace Amphitheatre",
        address: "Bandra West Promenade",
        city: "Mumbai",
      },
      startDate: daysFromNow(30, 19),
      endDate: daysFromNow(30, 23),
      status: "published",
      isFeatured: false,
      ticketTiers: [
        {
          name: "General Admission",
          description: "Entry + welcome beverage",
          price: 299,
          capacity: 150,
          availableSeats: 150,
          maxPerOrder: 5,
        },
        {
          name: "Front Row Lounge",
          description: "Reserved lounge seating + complimentary tasting platter",
          price: 799,
          capacity: 40,
          availableSeats: 40,
          maxPerOrder: 4,
        },
      ],
    },
  ];

  for (const eventData of sampleEvents) {
    let event = await Event.findOne({ slug: eventData.slug });
    if (!event) {
      event = new Event(eventData);
    } else {
      Object.assign(event, eventData);
    }
    await event.save();
  }

  console.log("\nSeed completed successfully!");
  console.log("------------------------------------------------------------");
  console.log(`Admin:     ${admin.email}     / Admin@1234`);
  console.log(`Organizer: ${organizer.email} / Organizer@1234`);
  console.log(`Attendee:  ${attendee.email}  / Attendee@1234`);
  console.log(`Events:    ${sampleEvents.length} multi-tier events created/updated`);
  console.log("------------------------------------------------------------");

  await disconnectDB();
};

seed().catch(async (err) => {
  console.error("Seed failed:", err);
  await disconnectDB();
  process.exit(1);
});
