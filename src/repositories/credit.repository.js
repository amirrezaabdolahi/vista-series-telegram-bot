export function createCreditRepository(db) {
  return {
    getBalance(userId) { return db.prepare("SELECT credit_balance FROM users WHERE id=?").get(userId)?.credit_balance ?? 0; },
    add({ userId, amount, type, paymentId = null, deliveryId = null, adminId = null, description = null, idempotencyKey }) {
      if (!Number.isInteger(amount) || amount === 0) throw new Error("Credit amount must be a non-zero integer");
      const tx = db.transaction(() => {
        if (idempotencyKey && db.prepare("SELECT 1 FROM credit_transactions WHERE idempotency_key=?").get(idempotencyKey)) return false;
        const user = db.prepare("SELECT credit_balance FROM users WHERE id=?").get(userId);
        if (!user) throw new Error("User not found");
        if (user.credit_balance + amount < 0) return false;
        db.prepare("UPDATE users SET credit_balance=credit_balance+?,updated_at=CURRENT_TIMESTAMP WHERE id=?").run(amount, userId);
        db.prepare(`INSERT INTO credit_transactions(user_id,payment_id,delivery_id,admin_id,amount,type,description,idempotency_key)
          VALUES(?,?,?,?,?,?,?,?)`).run(userId,paymentId,deliveryId,adminId,amount,type,description,idempotencyKey || null);
        return true;
      });
      return tx();
    },
    history(userId, limit = 10) { return db.prepare("SELECT * FROM credit_transactions WHERE user_id=? ORDER BY id DESC LIMIT ?").all(userId, limit); },
    totalCreditsSold() { return db.prepare("SELECT COALESCE(SUM(amount),0) total FROM credit_transactions WHERE type='purchase'").get().total; },
  };
}
