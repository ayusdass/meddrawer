import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Db } from "../lib/db";
import type { StripRead } from "../lib/match";
import { QuotaError } from "../lib/reader";
import { importBrands } from "../scripts/import-brands";
import { loadStrips, report, testStrips, unknownBrands, type Strip } from "../scripts/strip-test";
import { testDb } from "./helpers/db";

const read = (brand: string | null, readable = true): StripRead => ({ readable, brand, salts: [], expiry: null });
const strip = (file: string, brand: string): Strip => ({ file, brand, photo: Buffer.from(file) });

let db: Db;
let folder: string;
beforeAll(async () => {
  db = await testDb();
  await importBrands(db, "tests/fixtures/brands.csv");
  folder = mkdtempSync(join(tmpdir(), "strips-"));
});
afterAll(() => rmSync(folder, { recursive: true }));

describe("loadStrips", () => {
  const sheet = (text: string) => writeFileSync(join(folder, "expected.csv"), text);

  it("prepares each photo the way the app does", async () => {
    const big = sharp({ create: { width: 3200, height: 2400, channels: 3, background: "white" } });
    writeFileSync(join(folder, "a.jpg"), await big.withMetadata({ orientation: 6 }).jpeg().toBuffer());
    sheet("file,brand\na.jpg, Dolo 650 Tablet \n\n");
    const [only, ...rest] = await loadStrips(folder);
    expect(rest).toEqual([]);
    expect(only).toMatchObject({ file: "a.jpg", brand: "Dolo 650 Tablet" });
    const { format, width, height, exif } = await sharp(only.photo).metadata();
    expect({ format, width, height, exif }).toEqual({ format: "jpeg", width: 1200, height: 1600 });
  });

  it("names every photo it cannot open, before anything is sent", async () => {
    writeFileSync(join(folder, "phone.heic"), "not a photo we can open");
    sheet("file,brand\nmissing.jpg,Dolo 650 Tablet\nphone.heic,Dolo 650 Tablet\n");
    await expect(loadStrips(folder)).rejects.toThrow("missing.jpg, phone.heic");
  });

  it("refuses an empty sheet and a row without a brand", async () => {
    sheet("file,brand\n");
    await expect(loadStrips(folder)).rejects.toThrow("no strips");
    sheet("file,brand\na.jpg,\n");
    await expect(loadStrips(folder)).rejects.toThrow("row 1");
  });
});

it("finds brands in the sheet that are not in the medicine list, and suggests the closest", async () => {
  const strips = [strip("a", "dolo 650  tablet"), strip("b", "Dolo 650"), strip("c", "Qqqqq")];
  expect(await unknownBrands(db, strips)).toEqual([
    { brand: "Dolo 650", closest: "Dolo 650 Tablet" },
    { brand: "Qqqqq", closest: undefined },
  ]);
});

describe("testStrips", () => {
  it("sorts strips into right, wrong, no match and unreadable", async () => {
    const reader = vi
      .fn()
      .mockResolvedValueOnce(read("Dolo 650"))
      .mockResolvedValueOnce(read("Dolo 650"))
      .mockResolvedValueOnce(read("Qqqqq"))
      .mockResolvedValueOnce(read(null, false));
    const wait = vi.fn().mockResolvedValue(undefined);
    const strips = [
      strip("a", "DOLO 650 Tablet"),
      strip("b", "Atarax Syrup"),
      strip("c", "Atarax Syrup"),
      strip("d", "Atarax Syrup"),
    ];
    const results = await testStrips(db, strips, reader, wait);
    expect(results.map((r) => r.outcome)).toEqual(["right", "wrong", "none", "unreadable"]);
    expect(results[1]).toMatchObject({ read: "Dolo 650", got: ["Dolo 650 Tablet"] });
    expect(reader).toHaveBeenCalledWith(Buffer.from("a"), "image/jpeg");
    expect(wait).toHaveBeenCalledTimes(3); // between calls, not after the last
  });

  it("goes on after one failure, but stops when Gemini's limit is reached", async () => {
    const reader = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error("secret"), { status: 503 }))
      .mockResolvedValueOnce(read("Dolo 650"))
      .mockRejectedValueOnce(new QuotaError());
    const strips = ["a", "b", "c", "d"].map((file) => strip(file, "Dolo 650 Tablet"));
    const results = await testStrips(db, strips, reader, async () => {});
    expect(results.map((r) => r.outcome)).toEqual(["failed", "right", "limit"]);
    expect(results[0].read).toBe("Error 503");
  });
});

describe("report", () => {
  const results = (right: number, wrong: number) => [
    ...Array.from({ length: right }, (_, i) => ({ ...strip(`r${i}`, "A"), outcome: "right" as const, read: "A", got: ["A"] })),
    ...Array.from({ length: wrong }, (_, i) => ({ ...strip(`w${i}`, "A"), outcome: "wrong" as const, read: "B", got: ["B", "C"] })),
  ];

  it("passes at 90% of 50 strips, and not below", () => {
    expect(report(results(45, 5), 50)).toMatchObject({ passed: true });
    expect(report(results(44, 6), 50)).toMatchObject({ passed: false });
    // 89.8% must not be rounded up to a pass.
    expect(report(results(53, 6), 59)).toMatchObject({ passed: false });
  });

  it("does not pass a short or unfinished test", () => {
    expect(report(results(49, 0), 49)).toMatchObject({ passed: false });
    expect(report(results(50, 0), 60)).toMatchObject({ passed: false });
  });

  it("shows the share, the strips with no match and every wrong list", () => {
    const none = { ...strip("n", "D"), outcome: "none" as const, read: "Dd", got: [] };
    const { text } = report([...results(1, 1), none], 3);
    expect(text).toContain("Right brand in the top 3: 1 of 3 (33.3%)");
    expect(text).toContain("No match: 1");
    expect(text).toContain('w0: expected "A", read "B", got B | C');
    expect(text).toContain('n: expected "D", read "Dd", got nothing');
  });
});
