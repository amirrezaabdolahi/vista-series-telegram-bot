import test from "node:test";
import assert from "node:assert/strict";
import { createTestDb } from "../helpers/test-db.js";
import { createUserRepository } from "../../src/repositories/user.repository.js";
import { createAdminRepository } from "../../src/repositories/admin.repository.js";
import { createSeriesRepository } from "../../src/repositories/series.repository.js";
import { createEpisodeRepository } from "../../src/repositories/episode.repository.js";
import { createDeliveryRepository } from "../../src/repositories/delivery.repository.js";
import { createCreditRepository } from "../../src/repositories/credit.repository.js";
import { createDeliveryService } from "../../src/services/delivery.service.js";

test("delivery deducts one credit once and redelivery does not deduct again",async()=>{
  const db=createTestDb();const users=createUserRepository(db);const user=users.upsertFromTelegram({id:22});
  createAdminRepository(db,[11]);const sr=createSeriesRepository(db),series=sr.create("Published",11);sr.setStatus(series.id,"published");
  const er=createEpisodeRepository(db);er.registerSourceMessages(series.id,[[{chatId:-1001,messageId:10},{chatId:-1001,messageId:11}]]);
  const cr=createCreditRepository(db);cr.add({userId:user.id,amount:2,type:"purchase",idempotencyKey:"seed"});
  const dr=createDeliveryRepository(db);
  const service=createDeliveryService({db,userRepository:users,seriesRepository:sr,episodeRepository:er,deliveryRepository:dr,creditRepository:cr,env:{storageChannelId:-1001},logger:{error(){}}});
  const copied=[];const api={copyMessages:async(...args)=>{copied.push(args);return [];}};
  const first=await service.deliver({telegramUserId:22,seriesId:series.id,api});
  const second=await service.deliver({telegramUserId:22,seriesId:series.id,api});
  assert.equal(first.sent,1);assert.equal(second.sent,0);
  assert.equal(users.getById(user.id).credit_balance,1);
  assert.equal(copied.length,1);
  assert.equal(copied[0][3].protect_content,true);
  db.close();
});
