import { adminOnly } from "../middlewares/auth.middleware.js";
export function registerPaymentHandlers(bot,services) {
  const auth=adminOnly(services.adminRepository);
  bot.callbackQuery(/^payment:(approve|reject):(\d+)$/,auth,async ctx=>{
    await ctx.answerCallbackQuery();
    const action=ctx.match[1],id=Number(ctx.match[2]);
    try{
      const payment=action==="approve"?services.paymentService.approve(id,ctx.from.id):services.paymentService.reject(id,ctx.from.id);
      const status=action==="approve"?"تأیید شد":"رد شد";
      const text=`${ctx.callbackQuery.message.caption||ctx.callbackQuery.message.text||""}\n\nوضعیت نهایی: ${status}\nبررسی‌کننده: ${ctx.from.id}`;
      try{
        if(ctx.callbackQuery.message.photo)await ctx.editMessageCaption({caption:text,reply_markup:{inline_keyboard:[]}});
        else await ctx.editMessageText(text,{reply_markup:{inline_keyboard:[]}});
      }catch(e){services.logger.warn({err:e,paymentId:id},"Could not update review message");}
      try{await ctx.api.sendMessage(payment.user_id ? services.userRepository.getById(payment.user_id).telegram_id : "",action==="approve"?"پرداخت شما تأیید شد و اعتبار به حساب شما اضافه شد.":"پرداخت شما تأیید نشد. برای راهنمایی با پشتیبانی تماس بگیرید.");}
      catch(e){services.logger.warn({err:e,paymentId:id},"Could not notify payment owner");}
    }catch(e){await ctx.answerCallbackQuery({text:e.message,show_alert:true});}
  });
}
