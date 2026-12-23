import { NextRequest } from "next/server";
import sharp from "sharp";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getMedicine } from "../app/api/medicine/[id]/route";
import { POST as scan } from "../app/api/scan/route";
import { GET as search } from "../app/api/search/route";
import { getDb, type Db } from "../lib/db";
import { sameOrigin } from "../lib/origin";
import { readStrip } from "../lib/reader";
import { BadImageError, cleanImage } from "../lib/upload";
import { importBrands } from "../scripts/import-brands";
import { testDb } from "./helpers/db";

vi.mock("../lib/db");
vi.mock("../lib/reader", async (original) => ({
  ...(await original<typeof import("../lib/reader")>()),
  readStrip: vi.fn(),
}));

const URL_ = "https://meddrawer.test";
const WENT_WRONG = { error: "Something went wrong. Try again." };
const blank = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: "white" } });

let owner: Db;
let withGps: Buffer;
let log: ReturnType<typeof vi.spyOn>;

/** The same database, seen the way the running app sees it. */
const app: Db = {
  async query(sql, params) {
    await owner.query("set role app_server");
    try {
      return await owner.query(sql, params);
    } finally {
      await owner.query("reset role");
    }
  },
};

beforeAll(async () => {
  owner = await testDb();
  await importBrands(owner, "tests/fixtures/brands.csv");
  withGps = await blank(40, 20)
    .withExif({ IFD0: { Make: "SecretPhone" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "28/1 36/1 0/1" } })
    .jpeg()
    .toBuffer();
});
beforeEach(async () => {
  await owner.query("delete from scan_quota");
  log = vi.spyOn(console, "log").mockReset().mockImplementation(() => {});
  vi.mocked(getDb).mockReturnValue(app);
  vi.mocked(readStrip)
    .mockReset()
    .mockResolvedValue({ readable: true, brand: "Dolo 650", salts: [], expiry: null });
  vi.stubEnv("COOKIE_SECRET", "test-secret");
  vi.stubEnv("DAILY_SCAN_CAP", "100");
});

function post(headers: Record<string, string> = { origin: URL_, host: "meddrawer.test" }) {
  const body = new FormData();
  body.set("photo", new File([new Uint8Array(withGps)], "a.jpg", { type: "image/jpeg" }));
  return scan(new NextRequest(`${URL_}/api/scan`, { method: "POST", body, headers }));
}
const find = (q: string) =>
  search(new NextRequest(`${URL_}/api/search?q=${encodeURIComponent(q)}`));
const count = async (table: string) =>
  (await owner.query<{ n: number }>(`select count(*)::int as n from ${table}`)).rows[0].n;

describe("cleanImage", () => {
  it("refuses anything that is not a sound photo", async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><script>alert(1)</script></svg>';
    const noise = await sharp({
      create: { width: 300, height: 300, channels: 3, background: "white", noise: { type: "gaussian", mean: 128, sigma: 60 } },
    }).jpeg().toBuffer();
    const gif = await blank(9, 9).gif().toBuffer();
    for (const bad of [Buffer.from("just text"), Buffer.from(svg), noise.subarray(0, noise.length / 2), gif]) {
      await expect(cleanImage(bad)).rejects.toThrow(BadImageError);
    }
  });

  it("refuses more than 20 megapixels", async () => {
    await expect(cleanImage(await blank(5001, 4000).jpeg().toBuffer())).rejects.toThrow(BadImageError);
    await expect(cleanImage(await blank(5000, 4000).jpeg().toBuffer())).resolves.toBeInstanceOf(Buffer);
  });

  it("removes location and other hidden data", async () => {
    expect((await sharp(withGps).metadata()).exif).toBeDefined();
    const clean = await cleanImage(withGps);
    const { format, width, exif, icc, xmp, iptc } = await sharp(clean).metadata();
    expect({ format, width, exif, icc, xmp, iptc }).toEqual({ format: "jpeg", width: 40 });
    expect(clean.includes("SecretPhone")).toBe(false);
  });

  it("keeps a sideways photo the right way up", async () => {
    const sideways = await blank(40, 20).withMetadata({ orientation: 6 }).jpeg().toBuffer();
    expect(await sharp(await cleanImage(sideways)).metadata()).toMatchObject({ width: 20, height: 40 });
  });
});

describe("requests from other sites", () => {
  it("compares the sender with this site", () => {
    const from = (origin?: string) =>
      sameOrigin(new Request(URL_, { headers: { host: "meddrawer.test", ...(origin && { origin }) } }));
    expect(from(URL_)).toBe(true);
    for (const other of ["https://evil.test", "https://meddrawer.test.evil.test", "https://meddrawer.test:444", "null", undefined]) {
      expect(from(other)).toBe(false);
    }
  });

  it("refuses the scan and uses none of the limit", async () => {
    expect((await post({ origin: "https://evil.test", host: "meddrawer.test" })).status).toBe(403);
    expect((await post({ host: "meddrawer.test" })).status).toBe(403);
    expect(readStrip).not.toHaveBeenCalled();
    expect(await count("scan_quota")).toBe(0);
  });

  it("refuses a huge upload before reading it", async () => {
    const request = new NextRequest(`${URL_}/api/scan`, {
      method: "POST",
      body: "x",
      headers: { origin: URL_, host: "meddrawer.test", "content-length": "50000000" },
    });
    const read = vi.spyOn(request, "formData");
    expect((await scan(request)).status).toBe(413);
    expect(read).not.toHaveBeenCalled();
  });
});

it("sends Gemini the cleaned photo, not the original", async () => {
  expect((await post()).status).toBe(200);
  const [image, mime] = vi.mocked(readStrip).mock.calls[0];
  expect(mime).toBe("image/jpeg");
  expect(image.includes("SecretPhone")).toBe(false);
});

describe("search text", () => {
  it("is never run as SQL", async () => {
    expect((await find("'; drop table medicines;--")).status).toBe(200);
    expect(await count("medicines")).toBe(4);
  });

  it("may be 80 characters, not more", async () => {
    expect((await find("x".repeat(80))).status).toBe(200);
    expect((await find("x".repeat(81))).status).toBe(400);
  });
});

describe("when something breaks", () => {
  const secret = "postgres://owner:hunter2@db select brand from medicines";
  const lines = () => log.mock.calls.flat().join("\n");

  it("says only that it went wrong, and logs only the kind of error", async () => {
    vi.mocked(getDb).mockReturnValue({
      query: () => Promise.reject(Object.assign(new Error(secret), { code: "28P01" })),
    });
    const params = Promise.resolve({ id: "1" });
    const medicine = getMedicine(new NextRequest(`${URL_}/api/medicine/1`), { params });
    for (const response of await Promise.all([post(), find("private words"), medicine])) {
      expect(response.status).toBe(500);
      expect(await response.json()).toEqual(WENT_WRONG);
    }
    expect(log).toHaveBeenCalledTimes(3);
    expect(JSON.parse(log.mock.calls[0][0] as string)).toEqual({
      time: expect.any(String),
      route: expect.stringMatching(/^\/api\//),
      status: 500,
      error: "Error 28P01",
    });
    expect(lines()).not.toMatch(/hunter2|select|private words/);
  });

  it("hides Gemini's errors too", async () => {
    vi.mocked(readStrip).mockRejectedValue(new Error("bad key AIzaSECRET"));
    const response = await post();
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual(WENT_WRONG);
    expect(lines()).not.toContain("AIza");
  });

  it("names a missing setting in the log, but not to the visitor", async () => {
    vi.stubEnv("COOKIE_SECRET", "");
    const response = await post();
    expect(await response.json()).toEqual(WENT_WRONG);
    expect(JSON.parse(lines()).error).toBe("Missing COOKIE_SECRET");
  });

  it("logs a normal request without what was asked", async () => {
    await find("private words");
    expect(JSON.parse(lines())).toEqual({ time: expect.any(String), route: "/api/search", status: 200 });
  });
});

describe("the app's database login", () => {
  it("can do what the app needs", async () => {
    expect((await post()).status).toBe(200);
    expect((await (await find("dolo")).json()).matches).toHaveLength(1);
    expect(await count("scan_quota")).toBe(2);
  });

  it.each([
    "delete from medicines",
    "update medicines set brand = 'x'",
    "insert into medicines select * from medicines",
    "truncate medicines",
    "drop table medicines",
    "delete from scan_quota",
    "create table extra (id int)",
    "alter table medicines disable row level security",
  ])("cannot %s", async (sql) => {
    await expect(app.query(sql)).rejects.toThrow(/permission denied|must be owner/);
  });

  it("leaves Supabase's public roles seeing nothing", async () => {
    await owner.query("create role anon");
    await owner.query("grant select on medicines, scan_quota to anon");
    await owner.query("set role anon");
    const { rows } = await owner.query("select * from medicines").finally(() => owner.query("reset role"));
    expect(rows).toEqual([]);
  });
});
