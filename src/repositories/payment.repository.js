export function createPaymentRepository(db) {
  return {
    create(data) {
      const result = db.prepare(`INSERT INTO payments(payment_reference,user_id,amount,credits,package_name,receipt_type,receipt_file_id,receipt_text)
        VALUES(@reference,@userId,@amount,@credits,@packageName,@receiptType,@receiptFileId,@receiptText)`).run(data);
      return this.getById(result.lastInsertRowid);
    },
    getById(id) { return db.prepare("SELECT * FROM payments WHERE id=?").get(id); },
    getByReference(reference) { return db.prepare("SELECT * FROM payments WHERE payment_reference=?").get(reference); },
    setReviewMessage(id, chatId, messageId) { db.prepare("UPDATE payments SET review_chat_id=?,review_message_id=? WHERE id=?").run(String(chatId), messageId, id); },
    list(status = "pending_review", limit = 10, offset = 0) { return db.prepare("SELECT * FROM payments WHERE status=? ORDER BY id DESC LIMIT ? OFFSET ?").all(status, limit, offset); },
    count(status) { return db.prepare("SELECT COUNT(*) count FROM payments WHERE status=?").get(status).count; },
    review(id, adminId, status) {
      return db.prepare(`UPDATE payments SET status=?,reviewed_by=?,reviewed_at=CURRENT_TIMESTAMP
        WHERE id=? AND status='pending_review'`).run(status, String(adminId), id).changes === 1;
    },
    hasPendingForUser(userId) { return Boolean(db.prepare("SELECT 1 FROM payments WHERE user_id=? AND status='pending_review'").get(userId)); },
  };
}
