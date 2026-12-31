import { logger } from "../utils/logger.js";

export async function handleBotError(ctx, error) {
  logger.error({
    err: error,
    updateId: ctx.update?.update_id,
    telegramUserId: ctx.from?.id,
    operation: "telegram_update",
  }, "Bot update failed");

  try {
    if (ctx.callbackQuery) {
      await ctx.answerCallbackQuery({ text: "خطایی رخ داد. دوباره تلاش کنید.", show_alert: true });
    } else if (ctx.chat?.id) {
      await ctx.reply("خطایی رخ داد. لطفاً کمی بعد دوباره تلاش کنید.");
    }
  } catch (replyError) {
    logger.warn({ err: replyError }, "Could not send error response");
  }
}
