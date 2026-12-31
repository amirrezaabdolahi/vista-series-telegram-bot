import test from "node:test";
import assert from "node:assert/strict";
import { createTestDb } from "../helpers/test-db.js";
import { createUserRepository } from "../../src/repositories/user.repository.js";
import { createAdminRepository } from "../../src/repositories/admin.repository.js";
import { createPaymentRepository } from "../../src/repositories/payment.repository.js";
import { createCreditRepository } from "../../src/repositories/credit.repository.js";
import { createAuditRepository } from "../../src/repositories/audit.repository.js";
import { createPaymentService } from "../../src/services/payment.service.js";

test("payment approval grants credits exactly once",()=>{
  const db=createTestDb();
  const users=createUserRepository(db),admins=createAdminRepository(db,[111]);
  const user=users.upsertFromTelegram({id:222,first_name:"Test"});
  const payments=createPaymentRepository(db),credits=createCreditRepository(db),audit=createAuditRepository(db);
  const service=createPaymentService({db,paymentRepository:payments,creditRepository:credits,userRepository:users,auditRepository:audit});
  const p=service.create({telegramUserId:222,amount:50000,credits:3,packageName:"3 credits",receiptType:"text",receiptText:"paid"});
  assert.equal(service.approve(p.id,111).status,"pending_review");
  assert.equal(users.getById(user.id).credit_balance,3);
  assert.throws(()=>service.approve(p.id,111),/قبلاً بررسی شده/);
  assert.equal(db.prepare("SELECT COUNT(*) count FROM credit_transactions").get().count,1);
  db.close();
});
test("payment rejection does not grant credits",()=>{
  const db=createTestDb();const users=createUserRepository(db);users.upsertFromTelegram({id:222});
  const payments=createPaymentRepository(db),credits=createCreditRepository(db);
  const service=createPaymentService({db,paymentRepository:payments,creditRepository:credits,userRepository:users,auditRepository:createAuditRepository(db)});
  const p=service.create({telegramUserId:222,amount:50000,credits:3,packageName:"3 credits",receiptType:"text",receiptText:"paid"});
  service.reject(p.id,111);
  assert.equal(users.getByTelegramId(222).credit_balance,0);
  assert.equal(payments.getById(p.id).status,"rejected");
  db.close();
});
