import { beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../lib/db";
import { findMatches, searchByName, type StripRead } from "../lib/match";
import type { Salt } from "../lib/salt";
import { importBrands } from "../scripts/import-brands";
import { testDb } from "./helpers/db";

const salt = (name: string, strength: string | null): Salt => ({ name, strength });
const read = (brand: string | null, salts: Salt[]): StripRead => ({
  readable: true,
  brand,
  salts,
  expiry: null,
});

let db: Db;
beforeAll(async () => {
  db = await testDb();
  await importBrands(db, "tests/fixtures/brands.csv");
  const add = (id: number, brand: string, salts: Salt[]) =>
    db.query("insert into medicines values ($1, $2, 'Test Ltd', $3::jsonb, $4, false)", [
      id,
      brand,
      JSON.stringify(salts),
      salts.length === 2,
    ]);
  await add(1000001, "Medzol 40 Tablet", [salt("pantoprazole", "40mg")]);
  await add(1000002, "Medrol 40 Tablet", [salt("methylprednisolone", "40mg")]);
  await add(1000003, "Crocin Advance 500mg Tablet", [salt("paracetamol", "500mg")]);
  await add(1000004, "Supirocin Cream", [salt("mupirocin", "2%w/w")]);
  await add(1000005, "Metolar XR 50 Capsule", [salt("metoprolol succinate", "50mg")]);
  await add(1000006, "Fevkin Drops", [salt("paracetamol", "100mg/ml")]);
  await add(1000007, "Fevkin-T Tablet", [salt("paracetamol", "325mg")]);
  await add(1000008, "Fevkin 650 Tablet", [salt("paracetamol", "650mg")]);
  for (let i = 0; i < 5; i++) await add(1000010 + i, `Calpol ${i} Tablet`, [salt("paracetamol", "500mg")]);
});

describe("findMatches", () => {
  it("finds a misread brand", async () => {
    const [dolo] = await findMatches(db, read("Dol0 650", []));
    expect(dolo).toEqual({
      id: 58235,
      brand: "Dolo 650 Tablet",
      manufacturer: "Micro Labs Ltd",
      salts: [salt("paracetamol", "650mg")],
      maybeIncomplete: false,
    });
  });

  it("removes a brand whose salt or strength disagrees with the strip", async () => {
    expect(await findMatches(db, read("Dolo 650", [salt("ibuprofen", "400mg")]))).toEqual([]);
    expect(await findMatches(db, read("Dolo 650", [salt("paracetamol", "500mg")]))).toEqual([]);
  });

  it("keeps a brand when the strip's strength is unreadable", async () => {
    expect(await findMatches(db, read("Dolo 650", [salt("paracetamol", null)]))).toHaveLength(1);
  });

  it("offers only the right one of two brands a letter apart", async () => {
    const both = await findMatches(db, read("Medzol 40", []));
    expect(both.map((m) => m.brand)).toEqual(["Medzol 40 Tablet", "Medrol 40 Tablet"]);
    const one = await findMatches(db, read("Medzol 40", [salt("methylprednisolone", "40mg")]));
    expect(one.map((m) => m.brand)).toEqual(["Medrol 40 Tablet"]);
  });

  it("keeps a third salt printed on the strip", async () => {
    const printed = [
      salt("aceclofenac", "100mg"),
      salt("paracetamol", "325mg"),
      salt("serratiopeptidase", "15mg"),
    ];
    const [zerodol] = await findMatches(db, read("Zerodol-SP", printed));
    expect(zerodol.salts).toEqual(printed);
    expect(zerodol.maybeIncomplete).toBe(false);
  });

  it("finds a torn strip, and never shows its half-read strengths", async () => {
    const torn = [salt("aceclofenac", "1"), salt("paracetamol", "325"), salt("serratiopeptidase", "1")];
    const [zerodol] = await findMatches(db, read("Zerodol-SP", torn));
    expect(zerodol.salts).toEqual([
      salt("aceclofenac", "100mg"),
      salt("paracetamol", "325mg"),
      salt("serratiopeptidase", null),
    ]);
    expect(await findMatches(db, read("Dolo 650", [salt("paracetamol", "500")]))).toEqual([]);
  });

  it("removes a complete brand when the strip shows an extra salt", async () => {
    const printed = [salt("paracetamol", "650mg"), salt("caffeine", "50mg")];
    expect(await findMatches(db, read("Dolo 650", printed))).toEqual([]);
  });

  it("does not count a salt read twice as an extra one", async () => {
    const printed = [salt("paracetamol", "650mg"), salt("paracetamol", null)];
    expect(await findMatches(db, read("Dolo 650", printed))).toHaveLength(1);
  });

  it("removes a combination when the strip shows only one of its salts", async () => {
    expect(await findMatches(db, read("Zerodol-SP", [salt("aceclofenac", "100mg")]))).toEqual([]);
  });

  it("matches a salt printed with its form, and shows our plain name", async () => {
    const [dolo] = await findMatches(db, read("Dolo 650", [salt("paracetamol hydrochloride", "650mg")]));
    expect(dolo.salts).toEqual([salt("paracetamol", "650mg")]);
    expect(await findMatches(db, read("Dolo 650", [salt("paracetamol hydrochloride", "500mg")]))).toEqual([]);
  });

  it("does not treat a printed form as an extra salt", async () => {
    const printed = [salt("aceclofenac sodium", "100mg"), salt("paracetamol", "325mg")];
    const [zerodol] = await findMatches(db, read("Zerodol-SP", printed));
    expect(zerodol.salts).toEqual([salt("aceclofenac", "100mg"), salt("paracetamol", "325mg")]);
  });

  it("removes a brand with a different form of the same salt", async () => {
    expect(await findMatches(db, read("Metolar XR 50", [salt("metoprolol tartrate", "50mg")]))).toEqual([]);
  });

  it("puts a brand that starts with the short name read above a lookalike", async () => {
    const [first] = await findMatches(db, read("Crocin", []));
    expect(first.brand).toBe("Crocin Advance 500mg Tablet");
  });

  it("still checks the salts of a short-name match", async () => {
    expect(await findMatches(db, read("Crocin", [salt("paracetamol", "650mg")]))).toEqual([]);
  });

  it("warns when the strip's salts were unreadable", async () => {
    expect((await findMatches(db, read("Zerodol-SP", [])))[0].maybeIncomplete).toBe(true);
  });

  it("returns nothing without a close brand", async () => {
    expect(await findMatches(db, read("Qqqqq", []))).toEqual([]);
    expect(await findMatches(db, read(null, [salt("paracetamol", "650mg")]))).toEqual([]);
  });

  it("returns at most three", async () => {
    expect(await findMatches(db, read("Calpol", []))).toHaveLength(3);
  });
});

describe("searchByName", () => {
  it("finds a brand from a short typed name", async () => {
    expect((await searchByName(db, "dolo"))[0].brand).toBe("Dolo 650 Tablet");
  });

  it("puts a tablet of exactly that name above its drops and its cousins", async () => {
    const brands = (await searchByName(db, "fevkin")).map((match) => match.brand);
    expect(brands).toEqual(["Fevkin 650 Tablet", "Fevkin Drops", "Fevkin-T Tablet"]);
    expect((await searchByName(db, "fevkin drops"))[0].brand).toBe("Fevkin Drops");
  });

  it("keeps the ingredient warning", async () => {
    expect((await searchByName(db, "zerodol"))[0].maybeIncomplete).toBe(true);
  });

  it("returns at most three, and nothing for nonsense or blank text", async () => {
    expect(await searchByName(db, "calpol")).toHaveLength(3);
    expect(await searchByName(db, "qqqqq")).toEqual([]);
    expect(await searchByName(db, "  ")).toEqual([]);
  });
});
