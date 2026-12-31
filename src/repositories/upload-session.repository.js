export function createUploadSessionRepository(db) {
  return {
    create(seriesId, adminTelegramId) {
      const admin = db.prepare("SELECT id FROM admins WHERE telegram_id=? AND status='active'").get(String(adminTelegramId));
      if (!admin) throw new Error("Administrator not found");
      const result = db.prepare("INSERT INTO upload_sessions(series_id,admin_id) VALUES(?,?)").run(seriesId, admin.id);
      return this.getById(result.lastInsertRowid);
    },
    getActive() {
      return db.prepare(`SELECT us.*,s.title series_title,a.telegram_id admin_telegram_id
        FROM upload_sessions us JOIN series s ON s.id=us.series_id JOIN admins a ON a.id=us.admin_id
        WHERE us.status='active'`).get();
    },
    getById(id) { return db.prepare("SELECT * FROM upload_sessions WHERE id=?").get(id); },
    finish(id) { return db.prepare("UPDATE upload_sessions SET status='finished',completed_at=CURRENT_TIMESTAMP WHERE id=? AND status='active'").run(id); },
    cancel(id) { return db.prepare("UPDATE upload_sessions SET status='cancelled',completed_at=CURRENT_TIMESTAMP WHERE id=? AND status='active'").run(id); },
    listActive() { return db.prepare("SELECT * FROM upload_sessions WHERE status='active'").all(); },
  };
}
