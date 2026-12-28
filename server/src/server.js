const env = require("./config/env");
const { connectDB, disconnectDB } = require("./config/db");
const { startExpireHoldsJob, stopExpireHoldsJob } = require("./jobs/expireHolds.job");
const app = require("./app");

let server;

const startServer = async () => {
  try {
    await connectDB();
    startExpireHoldsJob();
    server = app.listen(env.PORT, () => {
      console.log(`EventHub v2 API running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
    });
  } catch (err) {
    console.error("Failed to start server:", err);
    process.exit(1);
  }
};

const shutdown = async (signal) => {
  console.log(`\n${signal} received. Shutting down gracefully...`);
  stopExpireHoldsJob();
  if (server) {
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  } else {
    await disconnectDB();
    process.exit(0);
  }
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

startServer();
