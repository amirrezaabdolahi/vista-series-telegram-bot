import test from "node:test";
import assert from "node:assert/strict";
import { createTestDb } from "../helpers/test-db.js";
import { createUserRepository } from "../../src/repositories/user.repository.js";
import { createUserService } from "../../src/services/user.service.js";

test("user registration is idempotent and updates profile",()=>{
  const db=createTestDb(),repo=createUserRepository(db),service=createUserService({userRepository:repo});
  const first=service.register({id:1,first_name:"One",username:"one"});
  const second=service.register({id:1,first_name:"Updated",username:"two"});
  assert.equal(first.id,second.id);assert.equal(second.first_name,"Updated");
  assert.equal(db.prepare("SELECT COUNT(*) count FROM users").get().count,1);
  db.close();
});
