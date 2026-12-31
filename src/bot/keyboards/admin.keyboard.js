import { InlineKeyboard } from "grammy";
export const adminMenuKeyboard = () => new InlineKeyboard()
  .text("افزودن سریال","admin:add-series").row()
  .text("مدیریت سریال‌ها","admin:series:0").row()
  .text("پرداخت‌ها","admin:payments").text("کاربران","admin:users").row()
  .text("تنظیم اعتبار","admin:credits").text("آمار","admin:stats").row()
  .text("تنظیمات","admin:settings");
export const adminBackKeyboard = () => new InlineKeyboard().text("بازگشت","admin:home");
