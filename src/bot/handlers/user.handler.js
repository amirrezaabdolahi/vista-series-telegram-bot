import { mainMenuKeyboard, backKeyboard, seriesListKeyboard } from "../keyboards/user.keyboard.js";
import { confirmDeliveryKeyboard, receiptKeyboard } from "../keyboards/payment.keyboard.js";
import { config } from "../../config/config.js";

export function registerUserHandlers(bot,services) {
  const {userService,seriesService,userRepository,creditService,deliveryRepository,settingsRepository}=services;
  bot.callbackQuery("user:home",async ctx=>{await ctx.answerCallbackQuery();await ctx.editMessageText("منوی اصلی ویستا:",{reply_markup:mainMenuKeyboard()});});
  bot.callbackQuery(/^user:series:(\d+)$/,async ctx=>{
    await ctx.answerCallbackQuery();
    const page=Number(ctx.match[1]);
    const rows=seriesService.listPublished(page,config.seriesPageSize+1);
    const hasNext=rows.length>config.seriesPageSize;
    const visible=rows.slice(0,config.seriesPageSize);
    await ctx.editMessageText(visible.length?"سریال موردنظر را انتخاب کنید:":"در حال حاضر سریالی منتشر نشده است.",{reply_markup:seriesListKeyboard(visible,page,hasNext)});
  });
  bot.callbackQuery(/^user:select:(\d+)$/,async ctx=>{
    await ctx.answerCallbackQuery();
    const id=Number(ctx.match[1]);
    const series=seriesService.get(id);
    if(!series||series.status!=="published"){await ctx.reply("این سریال در دسترس نیست.");return;}
    const user=userRepository.getByTelegramId(ctx.from.id);
    const existing=deliveryRepository.getForUser(user.id,id);
    if(!existing&&creditService.balance(user.id)<1){
      await ctx.reply("اعتبار کافی ندارید. برای خرید اعتبار از منوی زیر استفاده کنید.",{reply_markup:mainMenuKeyboard()});return;
    }
    await ctx.reply(`سریال انتخاب‌شده: ${series.title}\n${existing?"این سریال قبلاً برای شما فعال شده است.":"برای فعال‌سازی این سریال یک اعتبار مصرف می‌شود."}\n\nآماده تماشا هستید؟`,{reply_markup:confirmDeliveryKeyboard(id)});
  });
  bot.callbackQuery(/^user:confirm:(\d+)$/,async ctx=>{
    await ctx.answerCallbackQuery({text:"در حال آماده‌سازی سریال..."});
    try{
      const result=await services.deliveryService.deliver({telegramUserId:ctx.from.id,seriesId:Number(ctx.match[1]),api:ctx.api});
      await ctx.reply(result.redelivery?"ارسال مجدد سریال انجام شد.":"سریال با موفقیت فعال شد. از تماشا لذت ببرید!");
    }catch(error){await ctx.reply(error.message);}
  });
  bot.callbackQuery("user:buy",async ctx=>{
    await ctx.answerCallbackQuery();
    const card=settingsRepository.get("payment_card","تنظیم نشده");
    const holder=settingsRepository.get("payment_holder","تنظیم نشده");
    const price=settingsRepository.get("package_price","");
    const credits=Number(settingsRepository.get("package_credits",String(config.defaultPackageCredits)));
    const packageName=settingsRepository.get("package_name",config.defaultPackageName);
    const instructions=settingsRepository.get("payment_instructions","پس از واریز، تصویر رسید یا اطلاعات پرداخت را ارسال کنید.");
    if(!price||!/^\d+$/.test(price)||card==="تنظیم نشده"){await ctx.reply("در حال حاضر اطلاعات بسته خرید اعتبار کامل نشده است. لطفاً با پشتیبانی تماس بگیرید.",{reply_markup:backKeyboard()});return;}
    ctx.session.flow={type:"receipt",amount:Number(price),credits,packageName};
    await ctx.reply(`بسته: ${packageName}\nاعتبار: ${credits}\nمبلغ: ${Number(price).toLocaleString("fa-IR")} تومان\n\nشماره کارت:\n\`${card}\`\nبه نام: ${holder}\n\n${instructions}\n\nپس از پرداخت، رسید را به صورت عکس یا متن ارسال کنید.`,{parse_mode:"Markdown",reply_markup:receiptKeyboard()});
  });
  bot.callbackQuery("payment:receipt",async ctx=>{await ctx.answerCallbackQuery();ctx.session.flow={...(ctx.session.flow||{}),type:"receipt"};await ctx.reply("لطفاً تصویر رسید یا متن اطلاعات پرداخت را ارسال کنید.");});
  bot.callbackQuery("user:balance",async ctx=>{
    await ctx.answerCallbackQuery();
    const user=userRepository.getByTelegramId(ctx.from.id);
    await ctx.reply(`موجودی اعتبار شما: ${creditService.balance(user.id)}`,{reply_markup:backKeyboard()});
  });
  bot.callbackQuery("user:purchases",async ctx=>{
    await ctx.answerCallbackQuery();
    const user=userRepository.getByTelegramId(ctx.from.id);
    const rows=deliveryRepository.listForUser(user.id);
    const body=rows.length?rows.map(x=>`• ${x.title} — ${x.status}`).join("\n"):"هنوز خریدی ثبت نشده است.";
    await ctx.reply(`خریدهای شما:\n${body}`,{reply_markup:backKeyboard()});
  });
  bot.callbackQuery("user:help",async ctx=>{
    await ctx.answerCallbackQuery();
    const support=settingsRepository.get("support_contact",services.supportContact||"");
    await ctx.reply(`برای راهنمایی با پشتیبانی در ارتباط باشید:\n${support||"اطلاعات پشتیبانی تنظیم نشده است."}`,{reply_markup:backKeyboard()});
  });
  bot.on(["message:photo","message:text"],async ctx=>{
    const flow=ctx.session.flow;
    if(flow?.type!=="receipt")return;
    try{
      const photo=ctx.message.photo?.at(-1);
      const text=ctx.message.text?.trim();
      if(!photo&&!text)return;
      const payment=services.paymentService.create({
        telegramUserId:ctx.from.id,amount:flow.amount,credits:flow.credits,packageName:flow.packageName,
        receiptType:photo?"photo":"text",receiptFileId:photo?.file_id||null,receiptText:text||null
      });
      const user=userRepository.getByTelegramId(ctx.from.id);
      const caption=`درخواست پرداخت جدید\n\nکاربر: ${user.first_name||"-"} ${user.last_name||""}\nنام کاربری: ${user.username?`@${user.username}`:"ندارد"}\nشناسه تلگرام: ${user.telegram_id}\nمبلغ: ${payment.amount.toLocaleString("fa-IR")} تومان\nبسته: ${payment.package_name} (${payment.credits} اعتبار)\nشناسه پرداخت: ${payment.payment_reference}\nوضعیت: در انتظار بررسی`;
      const {paymentReviewKeyboard}=await import("../keyboards/payment.keyboard.js");
      const reviewChatId=services.paymentReviewChannelId;
      const sent=photo
        ?await ctx.api.sendPhoto(reviewChatId,photo.file_id,{caption,reply_markup:paymentReviewKeyboard(payment.id)})
        :await ctx.api.sendMessage(reviewChatId,`${caption}\n\nرسید متنی:\n${text}`,{reply_markup:paymentReviewKeyboard(payment.id)});
      services.paymentRepository.setReviewMessage(payment.id,reviewChatId,sent.message_id);
      ctx.session.flow=null;
      await ctx.reply("رسید شما با موفقیت ثبت شد و در انتظار بررسی مدیر است.",{reply_markup:mainMenuKeyboard()});
    }catch(error){await ctx.reply(error.message||"ثبت رسید انجام نشد. دوباره تلاش کنید.");}
  });
}
