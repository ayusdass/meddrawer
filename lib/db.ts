import "server-only";
import { Pool } from "pg";
import { errorType } from "./api";
import { env } from "./env";

export interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
}

let pool: Pool | undefined;

export function getDb(): Db {
  if (!pool) {
    pool = new Pool({ connectionString: env("DATABASE_URL") });
    // A dropped idle connection is reported here, and stops the server if nobody listens.
    pool.on("error", (error) => {
      const time = new Date().toISOString();
      console.log(JSON.stringify({ time, route: "database", error: errorType(error) }));
    });
  }
  return pool as Db;
}
