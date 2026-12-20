const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const env = require("./config/env");
const { getDbStatus } = require("./config/db");
const { apiLimiter } = require("./middleware/rateLimiter");
const { notFoundHandler, errorHandler } = require("./middleware/errorHandler");
const authRoutes = require("./routes/auth.routes");
const organizerRoutes = require("./routes/organizer.routes");
const eventRoutes = require("./routes/event.routes");
const adminRoutes = require("./routes/admin.routes");

const app = express();

app.set("trust proxy", 1);

app.use(helmet());
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  })
);

// Phase 4 note: Mount POST /api/orders/webhook with express.raw({ type: "application/json" })
// BEFORE express.json() so Razorpay webhook signature verification inspects the raw body.

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

app.get("/api/health", (req, res) => {
  const dbStatus = getDbStatus();
  const isHealthy = dbStatus === "connected";

  res.status(isHealthy ? 200 : 503).json({
    success: isHealthy,
    data: {
      status: isHealthy ? "ok" : "degraded",
      database: dbStatus,
      uptime: Math.round(process.uptime()),
      environment: env.NODE_ENV,
      timestamp: new Date().toISOString(),
    },
    message: isHealthy ? "EventHub API is healthy" : "Database connection is not ready",
  });
});

app.use("/api", apiLimiter);
app.use("/api/auth", authRoutes);
app.use("/api/organizers", organizerRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/admin", adminRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
