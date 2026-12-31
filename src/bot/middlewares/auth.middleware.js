export function adminOnly(adminRepository) {
  return async (ctx, next) => {
    if (!ctx.from || !adminRepository.isAdmin(ctx.from.id)) {
      if (ctx.callbackQuery) await ctx.answerCallbackQuery({text:"دسترسی غیرمجاز",show_alert:true});
      else await ctx.reply("شما به بخش مدیریت دسترسی ندارید.");
      return;
    }
    await next();
  };
}
