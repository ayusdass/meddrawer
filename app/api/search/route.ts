import type { NextRequest } from "next/server";
import { route } from "@/lib/api";
import { getDb } from "@/lib/db";
import { searchByName } from "@/lib/match";
import { NOT_FOUND } from "@/lib/messages";

const MAX_LENGTH = 80;

export const GET = route("/api/search", async (request: NextRequest) => {
  const text = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (text.length > MAX_LENGTH) return Response.json({ error: NOT_FOUND }, { status: 400 });
  return Response.json({ matches: text ? await searchByName(getDb(), text) : [] });
});
