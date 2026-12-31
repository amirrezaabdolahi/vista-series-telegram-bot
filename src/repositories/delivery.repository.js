export function createDeliveryRepository(db) {
  return {
    createOrGet(userId, seriesId) {
      const existing = db.prepare("SELECT * FROM deliveries WHERE user_id=? AND series_id=?").get(userId, seriesId);
      if (existing) return existing;
      const result = db.prepare("INSERT INTO deliveries(user_id,series_id) VALUES(?,?)").run(userId, seriesId);
      return db.prepare("SELECT * FROM deliveries WHERE id=?").get(result.lastInsertRowid);
    },
    getById(id) { return db.prepare("SELECT * FROM deliveries WHERE id=?").get(id); },
    getForUser(userId, seriesId) { return db.prepare("SELECT * FROM deliveries WHERE user_id=? AND series_id=?").get(userId, seriesId); },
    ensureItems(deliveryId, episodes) {
      const insert = db.prepare("INSERT OR IGNORE INTO delivery_items(delivery_id,episode_id) VALUES(?,?)");
      const tx = db.transaction(() => episodes.forEach(e => insert.run(deliveryId, e.id)));
      tx();
    },
    getItems(deliveryId) {
      return db.prepare(`SELECT di.*,e.episode_number FROM delivery_items di JOIN episodes e ON e.id=di.episode_id
        WHERE di.delivery_id=? ORDER BY e.episode_number`).all(deliveryId);
    },
    setDeliveryStatus(id, status) {
      db.prepare(`UPDATE deliveries SET status=?,started_at=COALESCE(started_at,CURRENT_TIMESTAMP),
        completed_at=CASE WHEN ?='completed' THEN CURRENT_TIMESTAMP ELSE completed_at END WHERE id=?`).run(status,status,id);
    },
    setItemStatus(id, status, error = null) {
      db.prepare(`UPDATE delivery_items SET status=?,sent_at=CASE WHEN ?='completed' THEN CURRENT_TIMESTAMP ELSE sent_at END,error_message=? WHERE id=?`)
        .run(status,status,error,id);
    },
    markRefunded(deliveryId) { return db.prepare("UPDATE deliveries SET status='failed' WHERE id=? AND status IN ('pending','sending','failed')").run(deliveryId).changes === 1; },
    listForUser(userId) {
      return db.prepare(`SELECT d.*,s.title FROM deliveries d JOIN series s ON s.id=d.series_id
        WHERE d.user_id=? ORDER BY d.id DESC LIMIT 20`).all(userId);
    },
    countCompleted() { return db.prepare("SELECT COUNT(*) count FROM deliveries WHERE status='completed'").get().count; },
  };
}
