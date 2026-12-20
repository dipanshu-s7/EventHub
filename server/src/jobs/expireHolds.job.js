const cron = require("node-cron");
const { releaseExpiredHolds } = require("../services/order.service");

let scheduledTask = null;

const runExpireHolds = async () => {
  try {
    const result = await releaseExpiredHolds();
    if (result.released > 0) {
      console.log(
        `[ExpireHoldsJob] Released seats for ${result.released} expired pending order(s).`
      );
    }
    return result;
  } catch (err) {
    console.error("[ExpireHoldsJob] Error releasing expired holds:", err.message);
    return { scanned: 0, released: 0 };
  }
};

const startExpireHoldsJob = () => {
  if (scheduledTask) return scheduledTask;

  // Runs every 2 minutes per architecture spec
  scheduledTask = cron.schedule("*/2 * * * *", runExpireHolds);
  console.log("[ExpireHoldsJob] Scheduled every 2 minutes.");
  return scheduledTask;
};

const stopExpireHoldsJob = () => {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }
};

module.exports = {
  runExpireHolds,
  startExpireHoldsJob,
  stopExpireHoldsJob,
};
