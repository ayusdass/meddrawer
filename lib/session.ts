import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { env } from "./env";

export type User = { id: string; name: string | null; email: string | null };

/** Without these settings the app works as before, with no sign-in button. */
export const signInReady = () =>
  Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY);

/** Supabase Auth for this one request. Only the server talks to it. */
export async function auth() {
  const jar = await cookies();
  const client = createServerClient(env("SUPABASE_URL"), env("SUPABASE_PUBLISHABLE_KEY"), {
    // Page scripts never need these cookies, so they cannot read them.
    cookieOptions: { httpOnly: true, secure: true, sameSite: "lax", path: "/" },
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (all) => all.forEach(({ name, value, options }) => jar.set(name, value, options)),
    },
  });
  return client.auth;
}

/** The signed-in person, after checking that Supabase really signed the token. */
export async function currentUser(): Promise<User | null> {
  if (!signInReady()) return null;
  const { data } = await (await auth()).getClaims();
  if (!data) return null;
  const { sub, email, user_metadata } = data.claims;
  return { id: sub, email: email ?? null, name: user_metadata?.full_name ?? null };
}

/** Clears the cookies on this device. The account may already be gone, so Supabase's answer does not matter. */
export async function signOut(): Promise<void> {
  await (await auth()).signOut({ scope: "local" });
}
