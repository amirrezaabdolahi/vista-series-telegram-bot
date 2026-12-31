import { BusinessError } from "../errors/business.error.js";

function isSupportedMedia(post) {
  return Boolean(post.video || post.document || post.photo?.length || post.animation);
}

export function createUploadService({ db, uploadSessionRepository, episodeRepository, auditRepository, storageChannelId }) {
  const insertStaging = db.prepare(`CREATE TABLE IF NOT EXISTS upload_staging_messages(
    id INTEGER PRIMARY KEY AUTOINCREMENT, session_id INTEGER NOT NULL REFERENCES upload_sessions(id),
    source_chat_id TEXT NOT NULL, source_message_id INTEGER NOT NULL, media_group_id TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(source_chat_id,source_message_id))`);
  insertStaging.run();
  return {
    registerChannelPost(post) {
      if (String(post.chat.id) !== String(storageChannelId)) return false;
      const session = uploadSessionRepository.getActive();
      if (!session || !isSupportedMedia(post)) return false;
      db.prepare(`INSERT OR IGNORE INTO upload_staging_messages(session_id,source_chat_id,source_message_id,media_group_id)
        VALUES(?,?,?,?)`).run(session.id,String(post.chat.id),post.message_id,post.media_group_id || null);
      return true;
    },
    count(sessionId) { return db.prepare("SELECT COUNT(*) count FROM upload_staging_messages WHERE session_id=?").get(sessionId).count; },
    finish(sessionId, adminId) {
      const session = uploadSessionRepository.getActive();
      if (!session || session.id !== Number(sessionId)) throw new BusinessError("جلسه آپلود فعال پیدا نشد.");
      if (String(session.admin_telegram_id) !== String(adminId)) throw new BusinessError("فقط مدیر آغازکننده می‌تواند آپلود را تمام کند.");
      const rows = db.prepare("SELECT * FROM upload_staging_messages WHERE session_id=? ORDER BY source_message_id").all(sessionId);
      if (!rows.length) throw new BusinessError("هنوز هیچ فایل معتبری در کانال ثبت نشده است.");
      const groups = [];
      const albumMap = new Map();
      for (const row of rows) {
        const key = row.media_group_id ? `album:${row.media_group_id}` : `message:${row.source_message_id}`;
        if (!albumMap.has(key)) {
          const group = [];
          albumMap.set(key,group);
          groups.push(group);
        }
        albumMap.get(key).push({chatId:row.source_chat_id,messageId:row.source_message_id,mediaGroupId:row.media_group_id});
      }
      const tx = db.transaction(() => {
        episodeRepository.registerSourceMessages(session.series_id,groups);
        uploadSessionRepository.finish(sessionId);
        db.prepare("DELETE FROM upload_staging_messages WHERE session_id=?").run(sessionId);
        auditRepository.record(adminId,"upload.finish","upload_session",sessionId,{episodes:groups.length,messages:rows.length});
      });
      tx();
      return { episodes:groups.length, messages:rows.length, seriesId:session.series_id };
    },
    cancel(sessionId, adminId) {
      const session = uploadSessionRepository.getActive();
      if (!session || session.id !== Number(sessionId)) throw new BusinessError("جلسه آپلود پیدا نشد.");
      if (String(session.admin_telegram_id) !== String(adminId)) throw new BusinessError("فقط مدیر آغازکننده می‌تواند آپلود را لغو کند.");
      const tx = db.transaction(() => {
        uploadSessionRepository.cancel(sessionId);
        db.prepare("DELETE FROM upload_staging_messages WHERE session_id=?").run(sessionId);
        auditRepository.record(adminId,"upload.cancel","upload_session",sessionId);
      });
      tx();
    },
  };
}
