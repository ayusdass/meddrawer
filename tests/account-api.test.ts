import { NextRequest } from "next/server";
import sharp from "sharp";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE as wipe, GET as account } from "../app/api/account/route";
import { DELETE as removeBox } from "../app/api/box/[id]/route";
import { GET as boxPhoto, PUT as changePhoto } from "../app/api/box/[id]/photo/route";
import { POST as save } from "../app/api/box/route";
import { DELETE as removeScan } from "../app/api/scans/[id]/route";
import { GET as scanPhoto } from "../app/api/scans/[id]/photo/route";
import { POST as record } from "../app/api/scans/route";
import { POST as scan } from "../app/api/scan/route";
import { getDb, type Db } from "../lib/db";
import { readStrip } from "../lib/reader";
import { currentUser, signInReady, signOut } from "../lib/session";
import { importBrands } from "../scripts/import-brands";
import { asApp, testDb } from "./helpers/db";

vi.mock("../lib/db");
vi.mock("../lib/session");
vi.mock("../lib/reader", async (original) => ({
  ...(await original<typeof import("../lib/reader")>()),
  readStrip: vi.fn(),
}));

const SITE = "https://meddrawer.test";
const asha = { id: "00000000-0000-4000-8000-00000000000a", name: "Asha", email: "asha@example.test" };
const bilal = { id: "00000000-0000-4000-8000-00000000000b", name: "Bilal", email: "bilal@example.test" };
const DOLO = "58235";

let owner: Db;
let big: Buffer;
beforeAll(async () => {
  owner = await testDb();
  await importBrands(owner, "tests/fixtures/brands.csv");
  big = await sharp({ create: { width: 1200, height: 600, channels: 3, background: "#c62" } })
    .withExif({ IFD0: { Make: "SecretPhone" } }).jpeg().toBuffer();
});
beforeEach(async () => {
  await owner.query("delete from auth.users");
  await owner.query("delete from scan_quota");
  await owner.query("insert into auth.users (id) values ($1), ($2)", [asha.id, bilal.id]);
  vi.spyOn(console, "log").mockReset().mockImplementation(() => {});
  vi.mocked(getDb).mockReturnValue(asApp(owner));
  vi.mocked(signInReady).mockReturnValue(true);
  vi.mocked(currentUser).mockResolvedValue(asha);
  vi.mocked(signOut).mockReset();
});

function ask(method: string, fields?: Record<string, string | Buffer>, origin = SITE) {
  const body = fields && new FormData();
  for (const [key, value] of Object.entries(fields ?? {})) {
    body!.set(key, typeof value === "string" ? value : new File([new Uint8Array(value)], "a.jpg", { type: "image/jpeg" }));
  }
  return new NextRequest(`${SITE}/api/x`, { method, body, headers: { origin, host: "meddrawer.test" } });
}
const at = (id: string) => ({ params: Promise.resolve({ id }) });
const mine = async () => (await account(ask("GET"))).json();

describe("GET /api/account", () => {
  it("says who is signed in, and hides the button when sign-in is not set up", async () => {
    expect(await mine()).toEqual({ signIn: true, user: { name: "Asha", email: asha.email, avatar: 10 }, box: [], scans: [] });
    vi.mocked(currentUser).mockResolvedValue(null);
    expect(await mine()).toEqual({ signIn: true, user: null, box: [], scans: [] });
    vi.mocked(signInReady).mockReturnValue(false);
    expect((await mine()).signIn).toBe(false);
  });

  it("must never be kept by a cache", async () => {
    expect((await account(ask("GET"))).headers.get("cache-control")).toBe("private, no-store");
  });
});

describe("the box", () => {
  it("lists what a cream is for, not what the tablet is for", async () => {
    await owner.query(
      `insert into medicines (id, brand, manufacturer, salts, maybe_incomplete, discontinued)
       values (900010, 'Paingo Gel', 'Test Ltd', '[{"name":"diclofenac","strength":null}]'::jsonb, false, false)
       on conflict do nothing`,
    );
    expect((await save(ask("POST", { medicineId: "900010" }))).status).toBe(200);
    expect((await mine()).box[0].uses).toEqual(["Joint pain from arthritis in the hands, elbows, knees and feet"]);
  });

  it("saves a medicine with a small, clean, uncropped photo", async () => {
    const response = await save(ask("POST", { medicineId: DOLO, expiry: "2028-08", photo: big }));
    expect(response.status).toBe(200);
    const { box } = await mine();
    expect(box[0]).toMatchObject({ expiry: "2028-08", hasPhoto: true, medicine: { brand: "Dolo 650 Tablet" } });
    expect(box[0].uses).toContain("Fever");

    const photo = await boxPhoto(ask("GET"), at(box[0].id));
    expect(photo.headers.get("content-type")).toBe("image/jpeg");
    expect(photo.headers.get("cache-control")).toBe("private, no-store");
    const bytes = Buffer.from(await photo.arrayBuffer());
    expect(await sharp(bytes).metadata()).toMatchObject({ width: 400, height: 200 });
    expect(bytes.length).toBeLessThan(60_000);
    expect(bytes.includes("SecretPhone")).toBe(false);
  });

  it("saves without a date or photo, and takes a photo later", async () => {
    const { id } = await (await save(ask("POST", { medicineId: DOLO }))).json();
    expect((await boxPhoto(ask("GET"), at(id))).status).toBe(404);
    expect((await changePhoto(ask("PUT", { photo: big }), at(id))).status).toBe(200);
    expect((await boxPhoto(ask("GET"), at(id))).status).toBe(200);
    expect((await changePhoto(ask("PUT", { photo: Buffer.from("no") }), at(id))).status).toBe(400);
  });

  it("refuses nonsense", async () => {
    for (const fields of [{}, { medicineId: "x" }, { medicineId: DOLO, expiry: "soon" }, { medicineId: DOLO, photo: Buffer.from("no") }]) {
      expect((await save(ask("POST", fields as Record<string, string>))).status).toBe(400);
    }
    expect((await save(ask("POST", { medicineId: "999" }))).status).toBe(404);
    expect((await removeBox(ask("DELETE"), at("1; drop table scans"))).status).toBe(404);
  });
});

it("records and deletes a past scan", async () => {
  const { id } = await (await record(ask("POST", { medicineId: DOLO, expiry: "2028-08", photo: big }))).json();
  expect((await mine()).scans[0]).toMatchObject({ id, brand: "Dolo 650 Tablet", hasPhoto: true });
  expect((await scanPhoto(ask("GET"), at(id))).status).toBe(200);
  expect((await removeScan(ask("DELETE"), at(id))).status).toBe(200);
  expect((await mine()).scans).toEqual([]);
});

describe("who may do what", () => {
  const changes = (id: string, origin?: string) => [
    save(ask("POST", { medicineId: DOLO }, origin)),
    removeBox(ask("DELETE", undefined, origin), at(id)),
    changePhoto(ask("PUT", { photo: big }, origin), at(id)),
    record(ask("POST", { medicineId: DOLO }, origin)),
    removeScan(ask("DELETE", undefined, origin), at(id)),
    wipe(ask("DELETE", undefined, origin)),
  ];

  it("refuses a big upload before reading it", async () => {
    const request = ask("POST", { medicineId: DOLO });
    request.headers.set("content-length", "5000000");
    const read = vi.spyOn(request, "formData");
    expect((await save(request)).status).toBe(413);
    expect(read).not.toHaveBeenCalled();
  });

  it("needs a signed-in person", async () => {
    vi.mocked(currentUser).mockResolvedValue(null);
    for (const response of await Promise.all(changes(asha.id))) expect(response.status).toBe(401);
    expect((await boxPhoto(ask("GET"), at(asha.id))).status).toBe(401);
  });

  it("refuses every change from another site", async () => {
    await save(ask("POST", { medicineId: DOLO }));
    for (const response of await Promise.all(changes(asha.id, "https://evil.test"))) {
      expect(response.status).toBe(403);
    }
    expect((await mine()).box).toHaveLength(1);
  });

  it("keeps one person out of another's things", async () => {
    const { id } = await (await save(ask("POST", { medicineId: DOLO, photo: big }))).json();
    vi.mocked(currentUser).mockResolvedValue(bilal);
    expect((await mine()).box).toEqual([]);
    expect((await boxPhoto(ask("GET"), at(id))).status).toBe(404);
    expect((await changePhoto(ask("PUT", { photo: big }), at(id))).status).toBe(404);
    expect((await removeBox(ask("DELETE"), at(id))).status).toBe(404);
    vi.mocked(currentUser).mockResolvedValue(asha);
    expect((await mine()).box).toHaveLength(1);
  });
});

it("deletes everything, then signs out", async () => {
  await save(ask("POST", { medicineId: DOLO, photo: big }));
  await record(ask("POST", { medicineId: DOLO, photo: big }));
  expect((await wipe(ask("DELETE"))).status).toBe(200);
  expect(signOut).toHaveBeenCalled();
  const { rows } = await owner.query<{ n: number }>("select count(*)::int as n from auth.users where id = $1", [asha.id]);
  expect(rows[0].n).toBe(0);
});

it("gives a signed-in person 20 scans, counted apart from guests", async () => {
  vi.mocked(readStrip).mockResolvedValue({ readable: true, brand: "Dolo 650", salts: [], expiry: null });
  vi.stubEnv("DAILY_SCAN_CAP", "100");
  const statuses = [];
  for (let i = 0; i < 21; i++) statuses.push((await scan(ask("POST", { photo: big }))).status);
  expect(statuses).toEqual([...Array(20).fill(200), 429]);
  const { rows } = await owner.query<{ key: string }>("select key from scan_quota order by key");
  expect(rows.map((row) => row.key)).toEqual(["app", `user:${asha.id}`]);
});
