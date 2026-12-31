export function createUserRepository(db) {
  const upsert = db.prepare(`
    INSERT INTO users (telegram_id, username, first_name, last_name)
    VALUES (@telegramId, @username, @firstName, @lastName)
    ON CONFLICT(telegram_id) DO UPDATE SET
      username=excluded.username, first_name=excluded.first_name,
      last_name=excluded.last_name, updated_at=CURRENT_TIMESTAMP
  `);
  return {
    upsertFromTelegram(user) {
      upsert.run({
        telegramId: String(user.id), username: user.username || null,
        firstName: user.first_name || null, lastName: user.last_name || null,
      });
      return this.getByTelegramId(user.id);
    },
    getByTelegramId(id) { return db.prepare("SELECT * FROM users WHERE telegram_id=?").get(String(id)); },
    getById(id) { return db.prepare("SELECT * FROM users WHERE id=?").get(id); },
    search(term, limit = 10) {
      const value = String(term).trim();
      return db.prepare(`SELECT * FROM users WHERE telegram_id=? OR username LIKE ? ORDER BY id DESC LIMIT ?`)
        .all(value, `%${value.replace(/^@/, "")}%`, limit);
    },
    setStatus(id, status) { return db.prepare("UPDATE users SET status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?").run(status, id); },
    listRecent(limit = 10, offset = 0) { return db.prepare("SELECT * FROM users ORDER BY id DESC LIMIT ? OFFSET ?").all(limit, offset); },
    count() { return db.prepare("SELECT COUNT(*) AS count FROM users").get().count; },
  };
}
