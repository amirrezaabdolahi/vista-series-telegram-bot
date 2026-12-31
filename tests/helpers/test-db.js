import Database from "better-sqlite3";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname,resolve } from "node:path";
const here=dirname(fileURLToPath(import.meta.url));
export function createTestDb() {
  const db=new Database(":memory:");
  db.pragma("foreign_keys = ON");
  db.exec(readFileSync(resolve(here,"../../src/database/schema.sql"),"utf8"));
  return db;
}
