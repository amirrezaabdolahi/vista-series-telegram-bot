import { InlineKeyboard } from "grammy";
export const paymentReviewKeyboard = (id) => new InlineKeyboard()
  .text("تأیید پرداخت",`payment:approve:${id}`)
  .text("رد پرداخت",`payment:reject:${id}`);
export const confirmDeliveryKeyboard = (id) => new InlineKeyboard()
  .text("تأیید و تماشا","user:confirm:"+id).text("انصراف","user:home");
export const receiptKeyboard = () => new InlineKeyboard().text("پرداخت را انجام داده‌ام","payment:receipt");
