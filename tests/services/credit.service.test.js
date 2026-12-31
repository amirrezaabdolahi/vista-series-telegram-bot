import test from "node:test";
import assert from "node:assert/strict";
import { createTestDb } from "../helpers/test-db.js";
import { createUserRepository } from "../../src/repositories/user.repository.js";
import { createCreditRepository } from "../../src/repositories/credit.repository.js";

test("credit ledger prevents negative balance and duplicate idempotency keys",()=>{
  const db=createTestDb();const users=createUserRepository(db);
  const user=users.upsertFromTelegram({id:123});
  const repo=createCreditRepository(db);
  assert.equal(repo.add({userId:user.id,amount:2,type:"purchase",idempotencyKey:"p1"}),true);
  assert.equal(repo.add({userId:user.id,amount:2,type:"purchase",idempotencyKey:"p1"}),false);
  assert.equal(repo.add({userId:user.id,amount:-3,type:"series_unlock",idempotencyKey:"d1"}),false);
  assert.equal(repo.getBalance(user.id),2);
  assert.equal(db.prepare("SELECT COUNT(*) count FROM credit_transactions").get().count,1);
  db.close();
});
