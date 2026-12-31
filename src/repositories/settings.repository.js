export function createSettingsRepository(db) {
  return {
    get(key, fallback = "") { return db.prepare("SELECT value FROM settings WHERE key=?").get(key)?.value ?? fallback; },
    set(key, value) { db.prepare(`INSERT INTO settings(key,value) VALUES(?,?)
      ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=CURRENT_TIMESTAMP`).run(key,String(value)); },
    all() { return Object.fromEntries(db.prepare("SELECT key,value FROM settings").all().map(x => [x.key,x.value])); },
  };
}
