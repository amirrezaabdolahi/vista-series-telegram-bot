import { createApp } from "./bot/app.js";
import { env } from "./config/env.js";
import { logger } from "./utils/logger.js";

console.log("ADMIN IDS:", env.adminIds);
console.log("ADMIN IDS:", env.storageChannelId);
console.log("ADMIN IDS:", env.paymentReviewChannelId);

const { bot, db } = createApp();
let stopping = false;

async function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  logger.info({ signal }, "Shutting down Vista Bot");
  try {
    await bot.stop();
  } catch (error) {
    logger.warn({ err: error }, "Bot stop warning");
  }
  try {
    db.close();
  } catch (error) {
    logger.error({ err: error }, "Database close failed");
  }
  process.exit(0);
}
process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));

try {
  await bot.api.setMyCommands([
    { command: "start", description: "شروع و نمایش منوی اصلی" },
    { command: "admin", description: "پنل مدیریت" },
    { command: "cancel", description: "لغو عملیات جاری" },
  ]);
  logger.info({ environment: env.nodeEnv }, "Starting Vista Bot");
  await bot.start({
    allowed_updates: ["message", "callback_query", "channel_post"],
    onStart: (info) =>
      logger.info({ username: info.username }, "Vista Bot is running"),
  });
} catch (error) {
  logger.fatal({ err: error }, "Startup failed");
  db.close();
  process.exit(1);
}
