import { NextResponse, type NextRequest } from "next/server";
import { route } from "@/lib/api";
import { getDb } from "@/lib/db";
import { env } from "@/lib/env";
import { guestId, newGuest } from "@/lib/guest";
import { findMatches } from "@/lib/match";
import { NOT_CLEAR, SCANS_FULL, WENT_WRONG } from "@/lib/messages";
import { sameOrigin } from "@/lib/origin";
import { takeScan } from "@/lib/quota";
import { QuotaError, readStrip } from "@/lib/reader";
import { currentUser } from "@/lib/session";
import { BadImageError, cleanImage } from "@/lib/upload";

const MAX_BYTES = 2 * 1024 * 1024;
const FORM_EXTRA = 10 * 1024; // the form around the photo
const GUEST_COOKIE = "guest";
const GUEST_SCANS = 5;
const USER_SCANS = 20;

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

function appCap(): number {
  const cap = Number(env("DAILY_SCAN_CAP"));
  if (!Number.isInteger(cap)) throw new Error("DAILY_SCAN_CAP is not set to a whole number");
  return cap;
}

async function scan(photo: Buffer, key: string, limit: number): Promise<NextResponse> {
  const db = getDb();
  const cap = appCap();
  // The person's own limit goes first, so one person cannot use up the app's cap.
  const allowed =
    (await takeScan(db, key, limit)) && (await takeScan(db, "app", cap));
  if (!allowed) return fail(SCANS_FULL, 429);

  try {
    const read = await readStrip(photo, "image/jpeg");
    if (!read.readable) return fail(NOT_CLEAR, 422);
    const matches = await findMatches(db, read);
    return NextResponse.json({ name: read.brand, matches, expiry: read.expiry });
  } catch (error) {
    if (error instanceof QuotaError) return fail(SCANS_FULL, 429);
    throw error;
  }
}

export const POST = route("/api/scan", async (request: NextRequest) => {
  if (!sameOrigin(request)) return fail(WENT_WRONG, 403);
  if (Number(request.headers.get("content-length")) > MAX_BYTES + FORM_EXTRA) {
    return fail(NOT_CLEAR, 413);
  }
  const form = await request.formData().catch(() => null);
  const file = form?.get("photo");
  if (!(file instanceof File)) return fail(NOT_CLEAR, 400);
  if (file.size > MAX_BYTES) return fail(NOT_CLEAR, 413);

  let photo: Buffer;
  try {
    photo = await cleanImage(Buffer.from(await file.arrayBuffer()));
  } catch (error) {
    if (error instanceof BadImageError) return fail(NOT_CLEAR, 400);
    throw error;
  }

  const user = await currentUser();
  if (user) return scan(photo, `user:${user.id}`, USER_SCANS);

  const known = guestId(request.cookies.get(GUEST_COOKIE)?.value);
  if (known) return scan(photo, `guest:${known}`, GUEST_SCANS);

  const cookie = newGuest();
  const response = await scan(photo, `guest:${guestId(cookie)}`, GUEST_SCANS);
  response.cookies.set(GUEST_COOKIE, cookie, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
  });
  return response;
});
