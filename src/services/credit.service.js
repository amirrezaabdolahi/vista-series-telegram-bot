import { BusinessError } from "../errors/business.error.js";
export function createCreditService({ creditRepository, auditRepository }) {
  return {
    balance(userId) { return creditRepository.getBalance(userId); },
    history(userId) { return creditRepository.history(userId); },
    adjust(userId, amount, adminId, description = "تنظیم دستی اعتبار") {
      if (!Number.isInteger(amount) || amount === 0) throw new BusinessError("مقدار اعتبار نامعتبر است.");
      const ok = creditRepository.add({ userId, amount, type:"admin_adjustment", adminId, description, idempotencyKey:`admin:${adminId}:${Date.now()}:${userId}` });
      if (!ok) throw new BusinessError("موجودی اعتبار کافی نیست.");
      auditRepository.record(adminId,"credit.adjust","user",userId,{amount,description});
    },
  };
}
