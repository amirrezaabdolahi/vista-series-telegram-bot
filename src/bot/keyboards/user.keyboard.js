import { InlineKeyboard } from "grammy";
export const mainMenuKeyboard = () => new InlineKeyboard()
  .text("سریال‌ها","user:series:0").row()
  .text("خرید اعتبار","user:buy").text("اعتبار من","user:balance").row()
  .text("خریدهای من","user:purchases").text("راهنما","user:help");
export const backKeyboard = () => new InlineKeyboard().text("بازگشت به منوی اصلی","user:home");
export function seriesListKeyboard(series,page,hasNext) {
  const keyboard = new InlineKeyboard();
  for (const item of series) keyboard.text(item.title,`user:select:${item.id}`).row();
  if (page>0) keyboard.text("قبلی",`user:series:${page-1}`);
  if (hasNext) keyboard.text("بعدی",`user:series:${page+1}`);
  keyboard.row().text("منوی اصلی","user:home");
  return keyboard;
}
