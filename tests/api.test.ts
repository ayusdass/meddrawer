import { NextRequest } from "next/server";
import sharp from "sharp";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getMedicine } from "../app/api/medicine/[id]/route";
import { POST as scan } from "../app/api/scan/route";
import { GET as search } from "../app/api/search/route";
import { getDb, type Db } from "../lib/db";
import { QuotaError, readStrip } from "../lib/reader";
import { importBrands } from "../scripts/import-brands";
import { testDb } from "./helpers/db";

vi.mock("../lib/db");
vi.mock("../lib/reader", async (original) => ({
  ...(await original<typeof import("../lib/reader")>()),
  readStrip: vi.fn(),
}));

const FULL = { error: "Photo reading is full for today. Type the name instead." };
const UNCLEAR = { error: "Not clear. Try again in better light." };
const dolo = {
  readable: true,
  brand: "Dolo 650",
  salts: [{ name: "paracetamol", strength: "650mg" }],
  expiry: "2027-08",
};

let db: Db;
let jpeg: Buffer;
beforeAll(async () => {
  jpeg = await sharp({ create: { width: 8, height: 8, channels: 3, background: "white" } }).jpeg().toBuffer();
  db = await testDb();
  await importBrands(db, "tests/fixtures/brands.csv");
});
beforeEach(async () => {
  await db.query("delete from scan_quota");
  vi.mocked(getDb).mockReturnValue(db);
  vi.mocked(readStrip).mockReset().mockResolvedValue(dolo);
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.stubEnv("COOKIE_SECRET", "test-secret");
  vi.stubEnv("DAILY_SCAN_CAP", "100");
});

const SITE = { origin: "https://meddrawer.test", host: "meddrawer.test" };
const photo = () => new File([new Uint8Array(jpeg)], "strip", { type: "image/jpeg" });
const notPhoto = (size: number) => new File([new Uint8Array(size)], "strip", { type: "image/jpeg" });

function post(file: File | null, cookie?: string) {
  const body = new FormData();
  if (file) body.set("photo", file);
  const headers = { ...SITE, ...(cookie && { cookie }) };
  return scan(new NextRequest("https://meddrawer.test/api/scan", { method: "POST", body, headers }));
}
const cookieOf = (response: Response) => response.headers.get("set-cookie")!.split(";")[0];
const usedScans = async () =>
  (await db.query<{ n: number }>("select coalesce(sum(count), 0)::int as n from scan_quota")).rows[0].n;

describe("POST /api/scan", () => {
  it("returns matches and the expiry", async () => {
    const response = await post(photo());
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.matches[0].brand).toBe("Dolo 650 Tablet");
    expect(body.expiry).toBe("2027-08");
    expect(body.name).toBe("Dolo 650");
  });

  it("refuses a file over 2 MB, and anything that is not a photo, without using a scan", async () => {
    expect((await post(notPhoto(2 * 1024 * 1024 + 1))).status).toBe(413);
    expect((await post(notPhoto(100))).status).toBe(400);
    expect((await post(notPhoto(0))).status).toBe(400);
    expect((await post(null)).status).toBe(400);
    const notAForm = new NextRequest("https://meddrawer.test/api/scan", {
      method: "POST",
      body: "hi",
      headers: SITE,
    });
    expect((await scan(notAForm)).status).toBe(400);
    expect(readStrip).not.toHaveBeenCalled();
    expect(await usedScans()).toBe(0);
  });

  it("says when the strip is unclear", async () => {
    vi.mocked(readStrip).mockResolvedValue({ readable: false, brand: null, salts: [], expiry: null });
    const response = await post(photo());
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual(UNCLEAR);
  });

  it("returns an empty list when nothing matches", async () => {
    vi.mocked(readStrip).mockResolvedValue({ ...dolo, brand: "Qqqqq" });
    const response = await post(photo());
    expect(response.status).toBe(200);
    expect((await response.json()).matches).toEqual([]);
  });

  it("says full when Gemini's quota is used up", async () => {
    vi.mocked(readStrip).mockRejectedValue(new QuotaError());
    const response = await post(photo());
    expect(response.status).toBe(429);
    expect(await response.json()).toEqual(FULL);
  });

  it("says full when the whole app reaches its cap", async () => {
    vi.stubEnv("DAILY_SCAN_CAP", "1");
    expect((await post(photo())).status).toBe(200);
    const response = await post(photo());
    expect(response.status).toBe(429);
    expect(await response.json()).toEqual(FULL);
    expect(readStrip).toHaveBeenCalledTimes(1);
  });

  it("gives one guest five scans, without spending the app's cap on the sixth", async () => {
    const cookie = cookieOf(await post(photo()));
    for (let i = 0; i < 4; i++) expect((await post(photo(), cookie)).status).toBe(200);
    expect((await post(photo(), cookie)).status).toBe(429);
    const { rows } = await db.query<{ count: number }>("select count from scan_quota where key = 'app'");
    expect(rows[0].count).toBe(5);
  });

  it("gives the guest a private cookie, and replaces an edited one", async () => {
    const first = await post(photo());
    const header = first.headers.get("set-cookie")!;
    expect(header).toMatch(/HttpOnly/i);
    expect(header).toMatch(/Secure/i);
    expect(header).toMatch(/SameSite=lax/i);

    const cookie = cookieOf(first);
    expect((await post(photo(), cookie)).headers.get("set-cookie")).toBeNull();
    const edited = cookie.replace(/=./, (start) => (start === "=a" ? "=b" : "=a"));
    expect(cookieOf(await post(photo(), edited))).not.toBe(edited);
  });
});

describe("GET /api/search", () => {
  const get = (query: string) => search(new NextRequest(`https://meddrawer.test/api/search${query}`));

  it("finds brands by name", async () => {
    const body = await (await get("?q=dolo")).json();
    expect(body.matches[0].brand).toBe("Dolo 650 Tablet");
  });

  it("returns an empty list for no text", async () => {
    expect(await (await get("")).json()).toEqual({ matches: [] });
  });
});

describe("GET /api/medicine/[id]", () => {
  const get = (path: string) =>
    getMedicine(new NextRequest(`https://meddrawer.test/api/medicine/${path}`), {
      params: Promise.resolve({ id: path.split("?")[0] }),
    });

  it("returns the medicine and its facts", async () => {
    const body = await (await get("246379")).json();
    expect(body.medicine).toMatchObject({ brand: "Zerodol-SP Tablet", maybeIncomplete: true });
    expect(body.facts.map((f: { name: string }) => f.name)).toEqual(["aceclofenac", "paracetamol"]);
    expect(body.unknown).toEqual([]);
    expect(body.foodTiming).toBe("ask");
  });

  it("shows only facts that fit the form", async () => {
    const insert = `insert into medicines (id, brand, manufacturer, salts, maybe_incomplete, discontinued)
      values ($1, $2, 'Test Ltd', $3, false, false) on conflict (id) do nothing`;
    const add = (id: number, brand: string, name: string) =>
      db.query(insert, [id, brand, JSON.stringify([{ name, strength: null }])]);
    await add(900001, "Paingo Gel", "diclofenac");
    await add(900002, "Paingo Injection", "diclofenac");
    await add(900003, "Cefgo Injection", "ceftriaxone");
    await add(900004, "Paingo Tablet", "diclofenac");
    const read = async (id: number) => (await get(String(id))).json();

    const gel = await read(900001);
    expect(gel).toMatchObject({ form: "skin", unknown: [] });
    expect(gel.facts[0].uses).not.toEqual((await read(900004)).facts[0].uses);
    const injection = await read(900002);
    expect(injection).toMatchObject({ form: "injection", unknown: [] });
    expect(injection.facts[0].uses).not.toEqual(gel.facts[0].uses);
    expect((await read(900004)).facts).toHaveLength(1);
    // Our ceftriaxone facts are about the injection.
    expect(await read(900003)).toMatchObject({ form: "injection", unknown: [] });
  });

  it("adds salts that were only on the strip", async () => {
    const body = await (await get("246379?salt=paracetamol&salt=serratiopeptidase")).json();
    expect(body.facts.map((f: { name: string }) => f.name)).toEqual(["aceclofenac", "paracetamol"]);
    expect(body.unknown).toEqual(["serratiopeptidase"]);
  });

  it("refuses oversized salt lists instead of dropping some", async () => {
    expect((await get(`246379?salt=${"x".repeat(81)}`)).status).toBe(400);
    expect((await get(`246379?${"salt=x&".repeat(51)}`)).status).toBe(400);
  });

  it.each(["999", "abc", "1.5", "99999999999999"])("returns 404 for %s", async (id) => {
    const response = await get(id);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Not found. Please ask a pharmacist." });
  });
});
