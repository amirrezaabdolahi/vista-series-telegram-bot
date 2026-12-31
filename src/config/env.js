import "dotenv/config";

function required(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

function numericChatId(name) {
  const value = required(name);
  if (!/^-?\d+$/.test(value)) throw new Error(`${name} must be a numeric Telegram chat ID`);
  return Number(value);
}

export const env = Object.freeze({
  nodeEnv: process.env.NODE_ENV || "development",
  botToken: required("BOT_TOKEN"),
  storageChannelId: numericChatId("STORAGE_CHANNEL_ID"),
  paymentReviewChannelId: numericChatId("PAYMENT_REVIEW_CHANNEL_ID"),
  adminIds: (process.env.ADMIN_IDS || "").split(",").map((v) => v.trim()).filter(Boolean).map(Number),
  databasePath: process.env.DATABASE_PATH || "./data/vista.sqlite",
  logLevel: process.env.LOG_LEVEL || "info",
  supportContact: process.env.SUPPORT_CONTACT || "",
  deliveryBatchSize: Math.min(100, Math.max(1, Number(process.env.DELIVERY_BATCH_SIZE || 50))),
});
