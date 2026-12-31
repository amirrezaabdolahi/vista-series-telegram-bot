import { mainMenuKeyboard } from "../keyboards/user.keyboard.js";
export function registerStartHandlers(bot,{userService}) {
  bot.command("start",async ctx=>{
    const user=userService.register(ctx.from);
    await ctx.reply(`سلام ${user.first_name || "دوست عزیز"}!\nبه ویستا خوش آمدید.\n\nسریال‌های اختصاصی هوش مصنوعی را تماشا کنید.`,{reply_markup:mainMenuKeyboard()});
  });
  bot.command("cancel",async ctx=>{
    ctx.session.flow=null;
    await ctx.reply("عملیات لغو شد.",{reply_markup:mainMenuKeyboard()});
  });
}
