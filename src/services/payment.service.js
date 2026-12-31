import { BusinessError } from "../errors/business.error.js";

export function createPaymentService({ db, paymentRepository, creditRepository, userRepository, auditRepository }) {
  return {
    create({ telegramUserId, amount, credits, packageName, receiptType, receiptFileId = null, receiptText = null }) {
      const user = userRepository.getByTelegramId(telegramUserId);
      if (!user) throw new BusinessError("ابتدا ربات را با دستور /start فعال کنید.");
      if (paymentRepository.hasPendingForUser(user.id)) throw new BusinessError("یک درخواست پرداخت شما هنوز در انتظار بررسی است.");
      if (!Number.isInteger(amount) || amount <= 0 || !Number.isInteger(credits) || credits <= 0) throw new BusinessError("اطلاعات بسته پرداخت نامعتبر است.");
      if (receiptType === "text" && (!receiptText || receiptText.length > 3000)) throw new BusinessError("متن رسید نامعتبر است.");
      const reference = `PAY-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2,7).toUpperCase()}`;
      return paymentRepository.create({ reference,userId:user.id,amount,credits,packageName,receiptType,receiptFileId,receiptText });
    },
    approve(paymentId, adminId) {
      const tx = db.transaction(() => {
        const payment = paymentRepository.getById(paymentId);
        if (!payment || payment.status !== "pending_review") throw new BusinessError("این پرداخت قبلاً بررسی شده یا وجود ندارد.");
        if (!paymentRepository.review(paymentId,adminId,"approved")) throw new BusinessError("وضعیت پرداخت تغییر کرده است.");
        const ok = creditRepository.add({
          userId: payment.user_id, amount: payment.credits, type:"purchase", paymentId,
          adminId, description:`خرید ${payment.package_name}`, idempotencyKey:`payment:${paymentId}:approved`,
        });
        if (!ok) throw new BusinessError("ثبت اعتبار ناموفق بود.");
        auditRepository.record(adminId,"payment.approve","payment",paymentId,{credits:payment.credits,amount:payment.amount});
        return payment;
      });
      return tx();
    },
    reject(paymentId, adminId) {
      const tx = db.transaction(() => {
        const payment = paymentRepository.getById(paymentId);
        if (!payment || payment.status !== "pending_review") throw new BusinessError("این پرداخت قبلاً بررسی شده یا وجود ندارد.");
        if (!paymentRepository.review(paymentId,adminId,"rejected")) throw new BusinessError("وضعیت پرداخت تغییر کرده است.");
        auditRepository.record(adminId,"payment.reject","payment",paymentId);
        return payment;
      });
      return tx();
    },
    get(id) { return paymentRepository.getById(id); },
  };
}
