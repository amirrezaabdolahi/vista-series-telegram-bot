export function createEpisodeRepository(db) {
  return {
    registerSourceMessages(seriesId, messages) {
      const insert = db.prepare("INSERT OR IGNORE INTO episode_messages(episode_id,source_chat_id,source_message_id,media_group_id) VALUES(?,?,?,?)");
      const createEpisode = db.prepare("INSERT INTO episodes(series_id,episode_number) VALUES(?,?)");
      const getEpisode = db.prepare("SELECT id FROM episodes WHERE series_id=? AND episode_number=?");
      const tx = db.transaction((groups) => {
        let next = db.prepare("SELECT COALESCE(MAX(episode_number),0)+1 n FROM episodes WHERE series_id=?").get(seriesId).n;
        for (const group of groups) {
          const result = createEpisode.run(seriesId, next++);
          const episodeId = result.lastInsertRowid;
          for (const msg of group) insert.run(episodeId, String(msg.chatId), msg.messageId, msg.mediaGroupId || null);
        }
      });
      tx(messages);
    },
    getEpisodes(seriesId) {
      return db.prepare(`SELECT e.id,e.series_id,e.episode_number,
        GROUP_CONCAT(em.source_message_id, ',') AS message_ids
        FROM episodes e JOIN episode_messages em ON em.episode_id=e.id
        WHERE e.series_id=? GROUP BY e.id ORDER BY e.episode_number`).all(seriesId)
        .map((row) => ({ ...row, messages: db.prepare("SELECT * FROM episode_messages WHERE episode_id=? ORDER BY source_message_id").all(row.id) }));
    },
    countForSeries(seriesId) { return db.prepare("SELECT COUNT(*) count FROM episodes WHERE series_id=?").get(seriesId).count; },
    reorder(seriesId, episodeId, newNumber) {
      const tx = db.transaction(() => {
        const current = db.prepare("SELECT * FROM episodes WHERE id=? AND series_id=?").get(episodeId, seriesId);
        if (!current) return false;
        const max = db.prepare("SELECT COUNT(*) n FROM episodes WHERE series_id=?").get(seriesId).n;
        if (!Number.isInteger(newNumber) || newNumber < 1 || newNumber > max) return false;
        // Move to a temporary number to avoid the unique(series_id, episode_number) constraint.
        db.prepare("UPDATE episodes SET episode_number=-id WHERE series_id=?").run(seriesId);
        const ordered = db.prepare("SELECT id FROM episodes WHERE series_id=? ORDER BY CASE WHEN id=? THEN 0 ELSE 1 END, episode_number").all(seriesId, episodeId);
        // Restore stable order with the selected episode inserted at the requested index.
        const ids = db.prepare("SELECT id FROM episodes WHERE series_id=? ORDER BY id").all(seriesId).map(x => x.id);
        ids.splice(ids.indexOf(episodeId), 1);
        ids.splice(newNumber - 1, 0, episodeId);
        const update = db.prepare("UPDATE episodes SET episode_number=? WHERE id=?");
        ids.forEach((id, i) => update.run(100000 + i + 1, id));
        ids.forEach((id, i) => update.run(i + 1, id));
        return true;
      });
      return tx();
    },
  };
}
