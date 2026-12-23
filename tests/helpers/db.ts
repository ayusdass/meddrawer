import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import type { Db } from "../../lib/db";

/** A fresh in-memory Postgres with the real schema loaded. */
export async function testDb(): Promise<Db> {
  const db = await PGlite.create({ extensions: { pg_trgm } });
  await db.exec(readFileSync("db/schema.sql", "utf8"));
  await db.exec(readFileSync("db/roles.sql", "utf8"));
  return db;
}
