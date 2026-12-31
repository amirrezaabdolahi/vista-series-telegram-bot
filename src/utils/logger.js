import pino from "pino";
import { env } from "../config/env.js";

export const logger = pino({
  level: env.logLevel,
  redact: ["*.token", "*.botToken", "BOT_TOKEN"],
  base: { service: "vista-bot", environment: env.nodeEnv },
  timestamp: pino.stdTimeFunctions.isoTime,
});
