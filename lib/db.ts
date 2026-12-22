import { Pool } from "pg";

export interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
}

let pool: Pool | undefined;

export function getDb(): Db {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  pool ??= new Pool({ connectionString: process.env.DATABASE_URL });
  return pool as Db;
}
