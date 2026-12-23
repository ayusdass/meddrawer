import type { Tx } from "./db";

/** Uses up one scan for today in India. False means the limit was already reached. */
export async function takeScan(db: Tx, key: string, limit: number): Promise<boolean> {
  // One statement, so scans arriving together cannot pass the limit.
  const { rows } = await db.query(
    `insert into scan_quota (key, day, count)
     select $1::text, (now() at time zone 'Asia/Kolkata')::date, 1 where $2::int > 0
     on conflict (key, day) do update set count = scan_quota.count + 1
       where scan_quota.count < $2::int
     returning count`,
    [key, limit],
  );
  return rows.length === 1;
}
