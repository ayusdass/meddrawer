import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import type { Db } from "../../lib/db";

/** A fresh in-memory Postgres with the real schema loaded. */
export async function testDb(): Promise<Db> {
  const db = await PGlite.create({ extensions: { pg_trgm } });
  // Supabase provides these itself.
  await db.exec(`create role anon; create role authenticated;
    create schema auth; create table auth.users (id uuid primary key);`);
  for (const file of ["schema", "roles", "accounts"]) {
    await db.exec(readFileSync(`db/${file}.sql`, "utf8"));
  }
  return db;
}

/** The same database, seen the way the running app sees it. */
export function asApp(owner: Db): Db {
  return {
    async query(sql, params) {
      await owner.query("set role app_server");
      try {
        return await owner.query(sql, params);
      } finally {
        await owner.query("reset role");
      }
    },
    transaction: (work) =>
      owner.transaction(async (tx) => {
        await tx.query("set local role app_server");
        return work(tx);
      }),
  };
}
