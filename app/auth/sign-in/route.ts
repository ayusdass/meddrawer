import type { NextRequest } from "next/server";
import { auth, signInReady } from "@/lib/session";

/** Sends the visitor to Google. Supabase refuses any return address that is not on its list. */
export async function GET(request: NextRequest) {
  const { origin } = request.nextUrl;
  const failed = `${origin}/?sign-in=failed`;
  if (!signInReady()) return Response.redirect(failed, 303);
  const { data, error } = await (await auth()).signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${origin}/auth/callback`, skipBrowserRedirect: true },
  });
  return Response.redirect(error ? failed : data.url!, 303);
}
