import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, expect, it } from "vitest";
import type { Db } from "../lib/db";
import { importBrands } from "../scripts/import-brands";
import { testDb } from "./helpers/db";

const FIXTURE = "tests/fixtures/brands.csv";

type Row = {
  id: number;
  brand: string;
  manufacturer: string;
  salts: { name: string; strength: string | null }[];
  maybe_incomplete: boolean;
  discontinued: boolean;
};

let db: Db;
beforeEach(async () => {
  db = await testDb();
});

async function brand(name: string): Promise<Row> {
  const { rows } = await db.query<Row>("select * from medicines where brand = $1", [name]);
  expect(rows).toHaveLength(1);
  return rows[0];
}

it("imports every row and is safe to run twice", async () => {
  expect(await importBrands(db, FIXTURE)).toBe(4);
  expect(await importBrands(db, FIXTURE)).toBe(4);
  const { rows } = await db.query<{ n: number }>("select count(*)::int as n from medicines");
  expect(rows[0].n).toBe(4);
});

it("flags a two-salt brand as possibly incomplete", async () => {
  await importBrands(db, FIXTURE);
  const zerodol = await brand("Zerodol-SP Tablet");
  expect(zerodol.salts.map((s) => s.name)).toEqual(["aceclofenac", "paracetamol"]);
  expect(zerodol.maybe_incomplete).toBe(true);
});

it("stores a single-salt brand as complete", async () => {
  await importBrands(db, FIXTURE);
  expect(await brand("Dolo 650 Tablet")).toEqual({
    id: 58235,
    brand: "Dolo 650 Tablet",
    manufacturer: "Micro Labs Ltd",
    salts: [{ name: "paracetamol", strength: "650mg" }],
    maybe_incomplete: false,
    discontinued: false,
  });
});

it("marks discontinued brands", async () => {
  await importBrands(db, FIXTURE);
  expect((await brand("Atarax Syrup")).discontinued).toBe(true);
});

it("updates a changed row on the next import", async () => {
  await importBrands(db, FIXTURE);
  await db.query("update medicines set brand = 'old name', discontinued = true where id = 58235");
  await importBrands(db, FIXTURE);
  expect((await brand("Dolo 650 Tablet")).discontinued).toBe(false);
});

it("stops on a salt it cannot read instead of dropping it", async () => {
  const csv = join(mkdtempSync(join(tmpdir(), "brands-")), "bad.csv");
  writeFileSync(
    csv,
    "id,name,Is_discontinued,manufacturer_name,short_composition1,short_composition2\n" +
      "7,Mystery Tablet,FALSE,Nobody Ltd,Paracetamol (325mg),(15mg)\n",
  );
  await expect(importBrands(db, csv)).rejects.toThrow(/row 7/);
});

it("hides both tables from roles without a policy", async () => {
  await importBrands(db, FIXTURE);
  await db.query("insert into scan_quota values ('guest', '2026-12-23', 1)");
  await db.query("create role visitor");
  await db.query("grant select on medicines, scan_quota to visitor");
  await db.query("set role visitor");
  expect((await db.query("select * from medicines")).rows).toEqual([]);
  expect((await db.query("select * from scan_quota")).rows).toEqual([]);
});
