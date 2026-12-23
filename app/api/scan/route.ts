import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { guestId, newGuest } from "@/lib/guest";
import { findMatches } from "@/lib/match";
import { NOT_CLEAR, SCANS_FULL } from "@/lib/messages";
import { takeScan } from "@/lib/quota";
import { QuotaError, readStrip } from "@/lib/reader";

const MAX_BYTES = 2 * 1024 * 1024;
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const GUEST_COOKIE = "guest";
const GUEST_SCANS = 5;

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

function appCap(): number {
  const cap = Number(process.env.DAILY_SCAN_CAP || NaN);
  if (!Number.isInteger(cap)) throw new Error("DAILY_SCAN_CAP is not set to a whole number");
  return cap;
}

async function scan(photo: File, guest: string): Promise<NextResponse> {
  const db = getDb();
  const cap = appCap();
  // The guest's own limit goes first, so one guest cannot use up the app's cap.
  const allowed =
    (await takeScan(db, `guest:${guest}`, GUEST_SCANS)) && (await takeScan(db, "app", cap));
  if (!allowed) return fail(SCANS_FULL, 429);

  try {
    const read = await readStrip(Buffer.from(await photo.arrayBuffer()), photo.type);
    if (!read.readable) return fail(NOT_CLEAR, 422);
    return NextResponse.json({ matches: await findMatches(db, read), expiry: read.expiry });
  } catch (error) {
    if (error instanceof QuotaError) return fail(SCANS_FULL, 429);
    throw error;
  }
}

export async function POST(request: NextRequest) {
  const form = await request.formData().catch(() => null);
  const photo = form?.get("photo");
  if (!(photo instanceof File) || !photo.size || !PHOTO_TYPES.includes(photo.type)) {
    return fail(NOT_CLEAR, 400);
  }
  if (photo.size > MAX_BYTES) return fail(NOT_CLEAR, 413);

  const known = guestId(request.cookies.get(GUEST_COOKIE)?.value);
  if (known) return scan(photo, known);

  const cookie = newGuest();
  const response = await scan(photo, guestId(cookie)!);
  response.cookies.set(GUEST_COOKIE, cookie, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
  });
  return response;
}
