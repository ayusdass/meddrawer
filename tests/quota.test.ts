import { beforeAll, beforeEach, expect, it } from "vitest";
import type { Db } from "../lib/db";
import { takeScan } from "../lib/quota";
import { testDb } from "./helpers/db";

let db: Db;
beforeAll(async () => {
  db = await testDb();
});
beforeEach(async () => {
  await db.query("delete from scan_quota");
});

it("allows five scans, then stops", async () => {
  const results = [];
  for (let i = 0; i < 6; i++) results.push(await takeScan(db, "a", 5));
  expect(results).toEqual([true, true, true, true, true, false]);
});

it("allows exactly five of ten scans at once", async () => {
  const results = await Promise.all(Array.from({ length: 10 }, () => takeScan(db, "a", 5)));
  expect(results.filter(Boolean)).toHaveLength(5);
});

it("counts each key and each day separately", async () => {
  expect(await takeScan(db, "a", 1)).toBe(true);
  expect(await takeScan(db, "b", 1)).toBe(true);
  expect(await takeScan(db, "a", 1)).toBe(false);
  await db.query("update scan_quota set day = day - 1");
  expect(await takeScan(db, "a", 1)).toBe(true);
});

it("allows nothing when the limit is zero", async () => {
  expect(await takeScan(db, "a", 0)).toBe(false);
});
