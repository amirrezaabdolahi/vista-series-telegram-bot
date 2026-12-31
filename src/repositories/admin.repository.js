export function createAdminRepository(db, configuredIds = []) {
  const syncConfigured = db.transaction(() => {
    for (const id of configuredIds) db.prepare(`
      INSERT INTO admins (telegram_id) VALUES (?) ON CONFLICT(telegram_id) DO UPDATE SET status='active'
    `).run(String(id));
  });
  syncConfigured();
  return {
    isAdmin(id) {
      return Boolean(db.prepare("SELECT 1 FROM admins WHERE telegram_id=? AND status='active'").get(String(id)));
    },
    getByTelegramId(id) { return db.prepare("SELECT * FROM admins WHERE telegram_id=?").get(String(id)); },
    list() { return db.prepare("SELECT * FROM admins ORDER BY id").all(); },
  };
}
