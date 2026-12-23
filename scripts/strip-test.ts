// Measures how often the app finds the right brand on real strips.
// 1. Put the photos in strips/, as JPEG, PNG or WebP.
// 2. Add a row for each to strips/expected.csv. Write the brand as the medicine list does: "Dolo 650 Tablet".
// 3. Run: npx tsx --conditions=react-server --env-file=.env.local scripts/strip-test.ts
// Each strip uses one request of your daily Gemini limit.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { parse } from "csv-parse/sync";
import { Pool } from "pg";
import sharp from "sharp";
import { errorType } from "../lib/api";
import type { Db } from "../lib/db";
import { env } from "../lib/env";
import { findMatches, searchByName } from "../lib/match";
import { QuotaError, readStrip } from "../lib/reader";
import { cleanImage } from "../lib/upload";

const FOLDER = "strips";
const PASS_SHARE = 0.9;
const MIN_STRIPS = 50;
// Keeps under Gemini's limit per minute. Raise it if yours, shown in Google AI Studio, is lower than 8.
const SECONDS_BETWEEN = 8;

export type Strip = { file: string; brand: string; photo: Buffer };
type Outcome = "right" | "wrong" | "none" | "unreadable" | "failed" | "limit";
type Result = Omit<Strip, "photo"> & { outcome: Outcome; read: string | null; got: string[] };

const same = (a: string, b: string) => {
  const plain = (text: string) => text.toLowerCase().replace(/\s+/g, " ").trim();
  return plain(a) === plain(b);
};

/** What the app does to a photo: the phone shrinks it (lib/shrink.ts), then the server cleans it. */
async function prepare(path: string): Promise<Buffer> {
  const shrunk = await sharp(await readFile(path))
    .autoOrient()
    .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 85 })
    .toBuffer();
  return cleanImage(shrunk);
}

/** Reads the answer sheet and opens every photo, so a mistake shows before any request is spent. */
export async function loadStrips(folder: string): Promise<Strip[]> {
  const rows: { file?: string; brand?: string }[] = parse(await readFile(join(folder, "expected.csv")), {
    columns: true,
    bom: true,
    trim: true,
    skip_empty_lines: true,
  });
  if (!rows.length) throw new Error("There are no strips in expected.csv yet");

  const strips: Strip[] = [];
  const unusable: string[] = [];
  for (const [i, { file, brand }] of rows.entries()) {
    if (!file || !brand) throw new Error(`Fill in both file and brand in row ${i + 1} of expected.csv`);
    try {
      strips.push({ file, brand, photo: await prepare(join(folder, file)) });
    } catch {
      unusable.push(file);
    }
  }
  if (unusable.length) {
    throw new Error(`Missing, or not a JPEG, PNG or WebP photo: ${unusable.join(", ")}`);
  }
  return strips;
}

/** Brands in the sheet that the medicine list does not have, so they can never be right. */
export async function unknownBrands(db: Db, strips: Strip[]) {
  const unknown: { brand: string; closest: string | undefined }[] = [];
  for (const brand of new Set(strips.map((strip) => strip.brand))) {
    const { rows } = await db.query(
      `select 1 from medicines where lower(brand) = lower(regexp_replace($1, '\\s+', ' ', 'g')) limit 1`,
      [brand],
    );
    if (!rows.length) unknown.push({ brand, closest: (await searchByName(db, brand))[0]?.brand });
  }
  return unknown;
}

export async function testStrips(
  db: Db,
  strips: Strip[],
  reader: (photo: Buffer, mime: string) => ReturnType<typeof readStrip> = readStrip,
  wait: () => Promise<unknown> = () => sleep(SECONDS_BETWEEN * 1000),
): Promise<Result[]> {
  const results: Result[] = [];
  for (const [i, { file, brand, photo }] of strips.entries()) {
    if (i) await wait();
    const add = (outcome: Outcome, read: string | null, got: string[] = []) =>
      results.push({ file, brand, outcome, read, got });
    try {
      const read = await reader(photo, "image/jpeg");
      const got = (await findMatches(db, read)).map((match) => match.brand);
      if (!read.readable) add("unreadable", null);
      else if (!got.length) add("none", read.brand);
      else add(got.some((name) => same(name, brand)) ? "right" : "wrong", read.brand, got);
    } catch (error) {
      if (error instanceof QuotaError) {
        add("limit", null);
        break;
      }
      add("failed", errorType(error));
    }
  }
  return results;
}

export function report(results: Result[], total: number): { text: string; passed: boolean } {
  const of = (outcome: Outcome) => results.filter((result) => result.outcome === outcome);
  const tested = results.length - of("failed").length - of("limit").length;
  const right = of("right").length;
  const list = (title: string, items: Result[], line: (item: Result) => string) =>
    items.length ? ["", title, ...items.map((item) => `  ${item.file}: ${line(item)}`)] : [];

  const lines = [
    `Right brand in the top 3: ${right} of ${tested} (${tested ? ((right / tested) * 100).toFixed(1) : 0}%)`,
    `Wrong list: ${of("wrong").length}`,
    `No match: ${of("none").length}`,
    `Too unclear to read: ${of("unreadable").length}`,
    ...list("Wrong lists", of("wrong"), (r) => `expected "${r.brand}", read "${r.read}", got ${r.got.join(" | ")}`),
    ...list("No match", of("none"), (r) => `expected "${r.brand}", read "${r.read}", got nothing`),
    ...list("Too unclear", of("unreadable"), (r) => `expected "${r.brand}"`),
    ...list("Could not be tested", of("failed"), (r) => r.read ?? ""),
    "",
  ];

  const finished = tested === total;
  const passed = finished && tested >= MIN_STRIPS && right / tested >= PASS_SHARE;
  if (of("limit").length) {
    lines.push("Gemini's limit was reached. If it is the limit per minute, raise SECONDS_BETWEEN. If it is the daily one, run this again tomorrow.");
  }
  if (!finished) lines.push(`NOT FINISHED: ${tested} of ${total} strips tested.`);
  else if (tested < MIN_STRIPS) lines.push(`TOO FEW: the pass mark needs at least ${MIN_STRIPS} strips.`);
  else lines.push(passed ? "PASS" : `FAIL: the pass mark is ${PASS_SHARE * 100}%.`);
  return { text: lines.join("\n"), passed };
}

async function main() {
  env("GEMINI_API_KEY"); // or every strip would fail one by one
  const pool = new Pool({ connectionString: env("DATABASE_URL") });
  try {
    const db = pool as Db;
    const strips = await loadStrips(FOLDER);
    for (const { brand, closest } of await unknownBrands(db, strips)) {
      console.log(`"${brand}" is not in the medicine list, so it will count as a miss.${closest ? ` Closest: "${closest}"` : ""}`);
    }
    const minutes = Math.ceil((strips.length * SECONDS_BETWEEN) / 60);
    console.log(`Testing ${strips.length} strips. This takes at least ${minutes} min.\n`);
    const { text, passed } = report(await testStrips(db, strips), strips.length);
    console.log(text);
    if (!passed) process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

if (process.argv[1]?.endsWith("strip-test.ts")) {
  main().catch((error) => {
    // Never the whole error: a database error can carry the login.
    console.error(error instanceof Error ? error.message : "Something went wrong");
    process.exitCode = 1;
  });
}
