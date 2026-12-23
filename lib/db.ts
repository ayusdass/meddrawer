import "server-only";
import { Pool } from "pg";
import { errorType } from "./api";
import { env } from "./env";

/** Something that runs queries: the database, or one open transaction. */
export interface Tx {
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
}

export interface Db extends Tx {
  /** All of `work` is saved, or none of it. */
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

let pool: Pool | undefined;

function getPool(): Pool {
  if (!pool) {
    pool = new Pool({ connectionString: env("DATABASE_URL") });
    // A dropped idle connection is reported here, and stops the server if nobody listens.
    pool.on("error", (error) => {
      const time = new Date().toISOString();
      console.log(JSON.stringify({ time, route: "database", error: errorType(error) }));
    });
  }
  return pool;
}

export function getDb(): Db {
  const open = getPool();
  return {
    query: (sql, params) => (open as Tx).query(sql, params),
    async transaction(work) {
      const client = await open.connect();
      let broken: Error | undefined;
      try {
        await client.query("begin");
        const result = await work(client as Tx);
        await client.query("commit");
        return result;
      } catch (error) {
        // A connection that cannot roll back must not be used again: it may still act as this person.
        await client.query("rollback").catch((failed: Error) => (broken = failed));
        throw error;
      } finally {
        client.release(broken);
      }
    },
  };
}
