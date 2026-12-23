// The app's own login cannot write medicines, so this needs the owner's. Keep it out of .env.local.
// Usage: npx tsx --env-file=.env.owner scripts/import-brands.ts path/to/indian_medicine_data.csv
import { createReadStream } from "node:fs";
import { parse } from "csv-parse";
import { Pool } from "pg";
import type { Tx } from "../lib/db";
import { parseSalt } from "../lib/salt";

const BATCH = 1000;

type CsvRow = {
  id: string;
  name: string;
  Is_discontinued: string;
  manufacturer_name: string;
  short_composition1: string;
  short_composition2: string;
};

function toMedicine(row: CsvRow) {
  const columns = [row.short_composition1, row.short_composition2].filter((c) => c.trim());
  const salts = columns.map((column) => {
    const salt = parseSalt(column);
    // A salt that silently disappears could hide an ingredient from the user.
    if (!salt) throw new Error(`Cannot read salt "${column}" in row ${row.id}`);
    return salt;
  });
  return {
    id: Number(row.id),
    brand: row.name.trim(),
    manufacturer: row.manufacturer_name.trim(),
    salts,
    maybe_incomplete: columns.length === 2,
    discontinued: row.Is_discontinued === "TRUE",
  };
}

async function save(db: Tx, batch: ReturnType<typeof toMedicine>[]) {
  await db.query(
    `insert into medicines (id, brand, manufacturer, salts, maybe_incomplete, discontinued)
     select id, brand, manufacturer, salts, maybe_incomplete, discontinued
     from jsonb_to_recordset($1::jsonb) as r(
       id int, brand text, manufacturer text, salts jsonb, maybe_incomplete boolean, discontinued boolean)
     on conflict (id) do update set
       brand = excluded.brand,
       manufacturer = excluded.manufacturer,
       salts = excluded.salts,
       maybe_incomplete = excluded.maybe_incomplete,
       discontinued = excluded.discontinued`,
    [JSON.stringify(batch)],
  );
}

/** Returns the number of rows read. Safe to run again: rows are matched by id. */
export async function importBrands(db: Tx, csvPath: string): Promise<number> {
  const file = createReadStream(csvPath);
  const rows = parse({ columns: true, bom: true });
  file.on("error", (error) => rows.destroy(error));

  let batch: ReturnType<typeof toMedicine>[] = [];
  let count = 0;
  for await (const row of file.pipe(rows) as AsyncIterable<CsvRow>) {
    batch.push(toMedicine(row));
    count++;
    if (batch.length === BATCH) {
      await save(db, batch);
      batch = [];
    }
  }
  if (batch.length) await save(db, batch);
  return count;
}

async function main(csvPath: string | undefined) {
  if (!csvPath || !process.env.OWNER_DATABASE_URL) {
    throw new Error("Pass the CSV path, and set OWNER_DATABASE_URL");
  }
  const pool = new Pool({ connectionString: process.env.OWNER_DATABASE_URL });
  try {
    console.log(await importBrands(pool as Tx, csvPath));
  } finally {
    await pool.end();
  }
}

if (process.argv[1]?.endsWith("import-brands.ts")) {
  main(process.argv[2]).catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
