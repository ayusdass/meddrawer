import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  addBoxItem, addScan, asUser, boxPhoto, deleteAccount, listBox, listScans,
  removeBoxItem, removeScan, scanPhoto, setBoxPhoto,
} from "../lib/account";
import type { Db } from "../lib/db";
import { importBrands } from "../scripts/import-brands";
import { asApp, testDb } from "./helpers/db";

const ASHA = "00000000-0000-4000-8000-00000000000a";
const BILAL = "00000000-0000-4000-8000-00000000000b";
const DOLO = 58235;
const ZERODOL = 246379;
const photo = Buffer.from("tiny photo");

let owner: Db;
let db: Db;
beforeAll(async () => {
  owner = await testDb();
  await importBrands(owner, "tests/fixtures/brands.csv");
  db = asApp(owner);
});
beforeEach(async () => {
  await owner.query("delete from auth.users");
  await owner.query("insert into auth.users (id) values ($1), ($2)", [ASHA, BILAL]);
});
const count = async (table: string) =>
  (await owner.query<{ n: number }>(`select count(*)::int as n from ${table}`)).rows[0].n;

describe("the box", () => {
  it("keeps a medicine with its expiry and photo", async () => {
    const id = await asUser(db, ASHA, (tx) => addBoxItem(tx, { medicineId: DOLO, expiry: "2028-08", photo }));
    const [item] = await asUser(db, ASHA, listBox);
    expect(item).toMatchObject({ id, expiry: "2028-08", hasPhoto: true, medicine: { id: DOLO, brand: "Dolo 650 Tablet" } });
    expect(await asUser(db, ASHA, (tx) => boxPhoto(tx, id!))).toEqual(photo);
  });

  it("does not list the same strip twice, but keeps two expiry dates apart", async () => {
    const add = (expiry: string | null, picture: Buffer | null = null) =>
      asUser(db, ASHA, (tx) => addBoxItem(tx, { medicineId: DOLO, expiry, photo: picture }));
    await add("2028-08", photo);
    await add("2028-08"); // no new photo, so the old one stays
    await add("2029-01");
    await add(null);
    await add(null);
    const items = await asUser(db, ASHA, listBox);
    expect(items.map((item) => item.expiry).sort()).toEqual(["2028-08", "2029-01", null]);
    expect(items.find((item) => item.expiry === "2028-08")!.hasPhoto).toBe(true);
  });

  it("changes a photo and removes an item", async () => {
    const id = (await asUser(db, ASHA, (tx) => addBoxItem(tx, { medicineId: DOLO, expiry: null, photo: null })))!;
    expect(await asUser(db, ASHA, (tx) => setBoxPhoto(tx, id, photo))).toBe(true);
    expect(await asUser(db, ASHA, (tx) => boxPhoto(tx, id))).toEqual(photo);
    expect(await asUser(db, ASHA, (tx) => removeBoxItem(tx, id))).toBe(true);
    expect(await asUser(db, ASHA, listBox)).toEqual([]);
  });

  it("refuses an unknown medicine, a wrong date and a big photo", async () => {
    const add = (change: object) =>
      asUser(db, ASHA, (tx) => addBoxItem(tx, { medicineId: DOLO, expiry: null, photo: null, ...change }));
    expect(await add({ medicineId: 999 })).toBeNull();
    await expect(add({ expiry: "2028-13" })).rejects.toThrow();
    await expect(add({ photo: Buffer.alloc(60_001) })).rejects.toThrow();
  });

  it("stops at 100 items", async () => {
    await asUser(db, ASHA, async (tx) => {
      for (let i = 0; i < 100; i++) {
        const expiry = `${2030 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`;
        await addBoxItem(tx, { medicineId: DOLO, expiry, photo: null });
      }
    });
    await expect(
      asUser(db, ASHA, (tx) => addBoxItem(tx, { medicineId: ZERODOL, expiry: null, photo: null })),
    ).rejects.toThrow("Box full");
    expect(await count("box_items")).toBe(100);
  });
});

it("keeps the newest 50 scans", async () => {
  await asUser(db, ASHA, async (tx) => {
    for (let i = 0; i < 52; i++) await addScan(tx, { medicineId: i ? DOLO : ZERODOL, expiry: null, photo });
  });
  const scans = await asUser(db, ASHA, listScans);
  expect(scans).toHaveLength(50);
  expect(scans[0]).toMatchObject({ brand: "Dolo 650 Tablet", hasPhoto: true });
});

describe("another person", () => {
  it("cannot see, change or delete anything", async () => {
    const box = (await asUser(db, ASHA, (tx) => addBoxItem(tx, { medicineId: DOLO, expiry: null, photo })))!;
    const scan = (await asUser(db, ASHA, (tx) => addScan(tx, { medicineId: DOLO, expiry: null, photo })))!;
    await asUser(db, BILAL, async (tx) => {
      expect(await listBox(tx)).toEqual([]);
      expect(await listScans(tx)).toEqual([]);
      expect(await boxPhoto(tx, box)).toBeNull();
      expect(await scanPhoto(tx, scan)).toBeNull();
      expect(await setBoxPhoto(tx, box, Buffer.from("changed"))).toBe(false);
      expect(await removeBoxItem(tx, box)).toBe(false);
      expect(await removeScan(tx, scan)).toBe(false);
      // Even with no "where" at all, as in a careless query of ours.
      for (const table of ["box_items", "scans"]) {
        expect((await tx.query(`select * from ${table}`)).rows).toEqual([]);
        await tx.query(`delete from ${table}`);
      }
      await tx.query("update box_items set photo = null");
    });
    expect(await asUser(db, ASHA, (tx) => boxPhoto(tx, box))).toEqual(photo);
    expect(await count("scans")).toBe(1);
  });

  it("cannot save something under someone else's name", async () => {
    const forge = asUser(db, BILAL, (tx) =>
      tx.query("insert into box_items (user_id, medicine_id) values ($1, $2)", [ASHA, DOLO]),
    );
    await expect(forge).rejects.toThrow(/row-level security/);
  });
});

it("shows nothing when nobody is signed in, also right after someone was", async () => {
  await asUser(db, ASHA, (tx) => addBoxItem(tx, { medicineId: DOLO, expiry: null, photo }));
  expect((await db.query("select * from box_items")).rows).toEqual([]);
  await expect(asUser(db, "not-a-user", listBox)).rejects.toThrow();
});

it("deletes the account with everything in it, and nobody else's", async () => {
  for (const user of [ASHA, BILAL]) {
    await asUser(db, user, async (tx) => {
      await addBoxItem(tx, { medicineId: DOLO, expiry: null, photo });
      await addScan(tx, { medicineId: DOLO, expiry: null, photo });
    });
  }
  await asUser(db, ASHA, deleteAccount);
  expect([await count("auth.users"), await count("box_items"), await count("scans")]).toEqual([1, 1, 1]);
  expect(await asUser(db, BILAL, listBox)).toHaveLength(1);
});

it("gives Supabase's public roles nothing", async () => {
  await asUser(db, ASHA, (tx) => addBoxItem(tx, { medicineId: DOLO, expiry: null, photo }));
  await owner.query("set role anon");
  try {
    await expect(owner.query("select * from box_items")).rejects.toThrow("permission denied");
    await expect(owner.query("select delete_my_account()")).rejects.toThrow("permission denied");
  } finally {
    await owner.query("reset role");
  }
});
