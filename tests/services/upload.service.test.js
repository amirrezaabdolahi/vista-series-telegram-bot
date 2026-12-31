import test from "node:test";
import assert from "node:assert/strict";
import { createTestDb } from "../helpers/test-db.js";
import { createAdminRepository } from "../../src/repositories/admin.repository.js";
import { createSeriesRepository } from "../../src/repositories/series.repository.js";
import { createEpisodeRepository } from "../../src/repositories/episode.repository.js";
import { createUploadSessionRepository } from "../../src/repositories/upload-session.repository.js";
import { createAuditRepository } from "../../src/repositories/audit.repository.js";
import { createUploadService } from "../../src/services/upload.service.js";

test("upload groups album posts into one episode and standalone post into another",()=>{
  const db=createTestDb();createAdminRepository(db,[11]);
  const series=createSeriesRepository(db).create("Test Series",11);
  const sessions=createUploadSessionRepository(db),episodes=createEpisodeRepository(db);
  const service=createUploadService({db,uploadSessionRepository:sessions,episodeRepository:episodes,auditRepository:createAuditRepository(db),storageChannelId:-100123});
  const session=sessions.create(series.id,11);
  service.registerChannelPost({chat:{id:-100123},message_id:1,video:{file_id:"a"},media_group_id:"album"});
  service.registerChannelPost({chat:{id:-100123},message_id:2,photo:[{file_id:"b"}],media_group_id:"album"});
  service.registerChannelPost({chat:{id:-100123},message_id:3,video:{file_id:"c"}});
  const result=service.finish(session.id,11);
  assert.equal(result.episodes,2);
  const registered=episodes.getEpisodes(series.id);
  assert.equal(registered.length,2);
  assert.equal(registered[0].messages.length,2);
  assert.equal(registered[1].messages.length,1);
  db.close();
});
test("only one active upload session is allowed",()=>{
  const db=createTestDb();createAdminRepository(db,[11,22]);
  const repo=createSeriesRepository(db),sessions=createUploadSessionRepository(db);
  const a=repo.create("A",11),b=repo.create("B",22);
  sessions.create(a.id,11);
  assert.throws(()=>sessions.create(b.id,22));
  db.close();
});
