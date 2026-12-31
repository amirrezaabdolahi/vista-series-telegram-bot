import { Bot, session } from "grammy";
import { env } from "../config/env.js";
import { createDatabase } from "../database/connection.js";
import { createUserRepository } from "../repositories/user.repository.js";
import { createAdminRepository } from "../repositories/admin.repository.js";
import { createSeriesRepository } from "../repositories/series.repository.js";
import { createEpisodeRepository } from "../repositories/episode.repository.js";
import { createUploadSessionRepository } from "../repositories/upload-session.repository.js";
import { createPaymentRepository } from "../repositories/payment.repository.js";
import { createCreditRepository } from "../repositories/credit.repository.js";
import { createDeliveryRepository } from "../repositories/delivery.repository.js";
import { createSettingsRepository } from "../repositories/settings.repository.js";
import { createAuditRepository } from "../repositories/audit.repository.js";
import { createUserService } from "../services/user.service.js";
import { createSeriesService } from "../services/series.service.js";
import { createUploadService } from "../services/upload.service.js";
import { createPaymentService } from "../services/payment.service.js";
import { createCreditService } from "../services/credit.service.js";
import { createDeliveryService } from "../services/delivery.service.js";
import { createStatisticsService } from "../services/statistics.service.js";
import { logger } from "../utils/logger.js";
import { handleBotError } from "../errors/error-handler.js";
import { registerStartHandlers } from "./handlers/start.handler.js";
import { registerUserHandlers } from "./handlers/user.handler.js";
import { registerAdminHandlers } from "./handlers/admin.handler.js";
import { registerPaymentHandlers } from "./handlers/payment.handler.js";

export function createApp({
  databasePath = env.databasePath,
  botToken = env.botToken,
  telegram = null,
} = {}) {
  const db = createDatabase(databasePath);
  const adminRepository = createAdminRepository(db, env.adminIds);
  const userRepository = createUserRepository(db);
  const seriesRepository = createSeriesRepository(db);
  const episodeRepository = createEpisodeRepository(db);
  const uploadSessionRepository = createUploadSessionRepository(db);
  const paymentRepository = createPaymentRepository(db);
  const creditRepository = createCreditRepository(db);
  const deliveryRepository = createDeliveryRepository(db);
  const settingsRepository = createSettingsRepository(db);
  const auditRepository = createAuditRepository(db);

  const services = {
    db,
    userRepository,
    adminRepository,
    seriesRepository,
    episodeRepository,
    uploadSessionRepository,
    paymentRepository,
    creditRepository,
    deliveryRepository,
    settingsRepository,
    auditRepository,
    logger,
    paymentReviewChannelId: env.paymentReviewChannelId,
    supportContact: env.supportContact,
  };
  services.userService = createUserService(services);
  services.seriesService = createSeriesService(services);
  services.uploadService = createUploadService({
    ...services,
    storageChannelId: env.storageChannelId,
  });
  services.paymentService = createPaymentService(services);
  services.creditService = createCreditService(services);
  services.deliveryService = createDeliveryService({
    ...services,
    env,
    logger,
  });
  services.statisticsService = createStatisticsService(services);

  const bot = telegram || new Bot(botToken);
  bot.use(session({ initial: () => ({ flow: null }) }));
  registerStartHandlers(bot, services);
  registerAdminHandlers(bot, services);
  registerUserHandlers(bot, services);
  registerPaymentHandlers(bot, services);

  bot.on("channel_post", async (ctx) => {
    try {
      const registered = services.uploadService.registerChannelPost(
        ctx.channelPost,
      );
      if (registered)
        logger.info(
          { chatId: ctx.chat.id, messageId: ctx.channelPost.message_id },
          "Storage message registered",
        );
    } catch (error) {
      logger.error({ err: error }, "Could not register storage channel post");
    }
  });
  bot.catch(async (err) => handleBotError(err.ctx, err.error));

  return { bot, db, services };
}
