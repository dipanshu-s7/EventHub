const mongoose = require("mongoose");
const env = require("./env");

const READY_STATE_MAP = {
  0: "disconnected",
  1: "connected",
  2: "connecting",
  3: "disconnecting",
};

const connectDB = async () => {
  const conn = await mongoose.connect(env.MONGO_URI);
  console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  return conn;
};

const disconnectDB = async () => {
  await mongoose.disconnect();
};

const getDbStatus = () => READY_STATE_MAP[mongoose.connection.readyState] || "unknown";

module.exports = {
  connectDB,
  disconnectDB,
  getDbStatus,
};
