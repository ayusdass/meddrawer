import type { Db, Tx } from "./db";
import type { Match } from "./match";

export type BoxItem = { id: string; expiry: string | null; hasPhoto: boolean; medicine: Match };
export type Scan = { id: string; brand: string; expiry: string | null; hasPhoto: boolean; at: string };
type New = { medicineId: number; expiry: string | null; photo: Buffer | null };

const MAX_BOX = 100;
const MAX_SCANS = 50;

export class BoxFullError extends Error {}

/** Runs `work` as one signed-in person. The database's own rules then hide everyone else's rows. */
export function asUser<T>(db: Db, userId: string, work: (tx: Tx) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    // `true` ends the setting with the transaction, so it cannot leak to the next request.
    await tx.query("select set_config('app.user_id', $1::uuid::text, true)", [userId]);
    return work(tx);
  });
}

const MEDICINE = `json_build_object('id', m.id, 'brand', m.brand, 'manufacturer', m.manufacturer,
  'salts', m.salts, 'maybeIncomplete', m.maybe_incomplete) as medicine`;

export async function listBox(tx: Tx): Promise<BoxItem[]> {
  const { rows } = await tx.query<BoxItem>(
    `select b.id, b.expiry, b.photo is not null as "hasPhoto", ${MEDICINE}
     from box_items b join medicines m on m.id = b.medicine_id order by b.created_at desc`,
  );
  return rows;
}

/** Saving the same strip again keeps one item. Null means we do not know the medicine. */
export async function addBoxItem(tx: Tx, { medicineId, expiry, photo }: New): Promise<string | null> {
  const { rows } = await tx.query<{ id: string }>(
    `insert into box_items (medicine_id, expiry, photo) select id, $2, $3 from medicines where id = $1
     on conflict (user_id, medicine_id, expiry)
       do update set photo = coalesce(excluded.photo, box_items.photo)
     returning id`,
    [medicineId, expiry, photo],
  );
  const count = await tx.query<{ n: number }>("select count(*)::int as n from box_items");
  if (count.rows[0].n > MAX_BOX) throw new BoxFullError("Box full");
  return rows[0]?.id ?? null;
}

export async function setBoxPhoto(tx: Tx, id: string, photo: Buffer): Promise<boolean> {
  const sql = "update box_items set photo = $2 where id = $1 returning id";
  return (await tx.query(sql, [id, photo])).rows.length === 1;
}

export async function removeBoxItem(tx: Tx, id: string): Promise<boolean> {
  return (await tx.query("delete from box_items where id = $1 returning id", [id])).rows.length === 1;
}

export async function listScans(tx: Tx): Promise<Scan[]> {
  const { rows } = await tx.query<Scan>(
    `select s.id, m.brand, s.expiry, s.photo is not null as "hasPhoto", s.created_at as at
     from scans s join medicines m on m.id = s.medicine_id order by s.created_at desc`,
  );
  return rows;
}

export async function addScan(tx: Tx, { medicineId, expiry, photo }: New): Promise<string | null> {
  const { rows } = await tx.query<{ id: string }>(
    `insert into scans (medicine_id, expiry, photo) select id, $2, $3 from medicines where id = $1
     returning id`,
    [medicineId, expiry, photo],
  );
  await tx.query(
    `delete from scans where id in (select id from scans order by created_at desc offset ${MAX_SCANS})`,
  );
  return rows[0]?.id ?? null;
}

export async function removeScan(tx: Tx, id: string): Promise<boolean> {
  return (await tx.query("delete from scans where id = $1 returning id", [id])).rows.length === 1;
}

async function photoFrom(tx: Tx, table: "box_items" | "scans", id: string): Promise<Buffer | null> {
  const { rows } = await tx.query<{ photo: Uint8Array | null }>(
    `select photo from ${table} where id = $1`,
    [id],
  );
  return rows[0]?.photo ? Buffer.from(rows[0].photo) : null;
}
export const boxPhoto = (tx: Tx, id: string) => photoFrom(tx, "box_items", id);
export const scanPhoto = (tx: Tx, id: string) => photoFrom(tx, "scans", id);

/** Removes the person, and with them the box, the scans and the photos. */
export async function deleteAccount(tx: Tx): Promise<void> {
  await tx.query("select delete_my_account()");
}
