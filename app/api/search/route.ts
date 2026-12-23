import type { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { searchByName } from "@/lib/match";

export async function GET(request: NextRequest) {
  const text = request.nextUrl.searchParams.get("q")?.trim();
  return Response.json({ matches: text ? await searchByName(getDb(), text) : [] });
}
