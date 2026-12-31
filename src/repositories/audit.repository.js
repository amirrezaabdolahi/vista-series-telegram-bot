export function createAuditRepository(db) {
  return {
    record(adminId, action, entityType = null, entityId = null, details = null) {
      db.prepare("INSERT INTO admin_audit_logs(admin_telegram_id,action,entity_type,entity_id,details) VALUES(?,?,?,?,?)")
        .run(String(adminId),action,entityType,entityId,details ? JSON.stringify(details) : null);
    },
  };
}
