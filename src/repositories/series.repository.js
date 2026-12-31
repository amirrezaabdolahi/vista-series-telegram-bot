export function createSeriesRepository(db) {
  return {
    create(title, adminId) {
      const admin = db.prepare("SELECT id FROM admins WHERE telegram_id=?").get(String(adminId));
      const result = db.prepare("INSERT INTO series(title,created_by) VALUES(?,?)").run(title.trim(), admin?.id ?? null);
      return this.getById(result.lastInsertRowid);
    },
    getById(id) { return db.prepare("SELECT * FROM series WHERE id=? AND deleted_at IS NULL").get(id); },
    listPublished(limit, offset) {
      return db.prepare("SELECT * FROM series WHERE status='published' AND deleted_at IS NULL ORDER BY id DESC LIMIT ? OFFSET ?").all(limit, offset);
    },
    listAll(limit = 10, offset = 0) {
      return db.prepare(`SELECT s.*, (SELECT COUNT(*) FROM episodes e WHERE e.series_id=s.id) episode_count
        FROM series s WHERE s.deleted_at IS NULL AND s.status!='archived' ORDER BY s.id DESC LIMIT ? OFFSET ?`).all(limit, offset);
    },
    countPublished() { return db.prepare("SELECT COUNT(*) count FROM series WHERE status='published' AND deleted_at IS NULL").get().count; },
    rename(id, title) { return db.prepare("UPDATE series SET title=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND deleted_at IS NULL").run(title.trim(), id); },
    setStatus(id, status) { return db.prepare("UPDATE series SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND deleted_at IS NULL").run(status, id); },
    archive(id) { return db.prepare("UPDATE series SET status='archived',deleted_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=?").run(id); },
  };
}
