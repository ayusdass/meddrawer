import type { NextRequest } from "next/server";
import { auth, signInReady } from "@/lib/session";

/** Google and Supabase send the visitor back here with a code that works once. */
export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const ok =
    signInReady() && code && !(await (await auth()).exchangeCodeForSession(code)).error;
  return Response.redirect(ok ? `${origin}/#box` : `${origin}/?sign-in=failed`, 303);
}
