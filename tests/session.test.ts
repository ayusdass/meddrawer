import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as callback } from "../app/auth/callback/route";
import { GET as signIn } from "../app/auth/sign-in/route";
import { currentUser } from "../lib/session";

type Cookie = { name: string; value: string; options?: Record<string, unknown> };
const jar = new Map<string, Cookie>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    getAll: () => [...jar.values()],
    set: (name: string, value: string, options: Record<string, unknown>) => jar.set(name, { name, value, options }),
  }),
}));

const SITE = "https://meddrawer.test";
beforeEach(() => {
  jar.clear();
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.stubEnv("SUPABASE_URL", "https://project.supabase.test");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
});

describe("signing in", () => {
  it("sends the visitor to Google, with a cookie page scripts cannot read", async () => {
    const response = await signIn(new NextRequest(`${SITE}/auth/sign-in`));
    const to = new URL(response.headers.get("location")!);
    expect(to.origin).toBe("https://project.supabase.test");
    expect(to.searchParams.get("provider")).toBe("google");
    expect(to.searchParams.get("redirect_to")).toBe(`${SITE}/auth/callback`);
    expect(to.searchParams.get("code_challenge")).toBeTruthy();
    expect(jar.size).toBeGreaterThan(0);
    for (const { options } of jar.values()) {
      expect(options).toMatchObject({ httpOnly: true, secure: true, sameSite: "lax" });
    }
  });

  it("goes home with a message when Google's answer is missing or refused", async () => {
    const fetched = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 400 }));
    for (const query of ["", "?error=access_denied", "?code=made-up"]) {
      const response = await callback(new NextRequest(`${SITE}/auth/callback${query}`));
      expect(response.headers.get("location")).toBe(`${SITE}/?sign-in=failed`);
    }
    fetched.mockRestore();
  });

  it("goes home when sign-in is not set up", async () => {
    vi.stubEnv("SUPABASE_URL", "");
    const response = await signIn(new NextRequest(`${SITE}/auth/sign-in`));
    expect(response.headers.get("location")).toBe(`${SITE}/?sign-in=failed`);
    expect(await currentUser()).toBeNull();
  });
});

it("trusts no made-up session", async () => {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const claims = { sub: "00000000-0000-4000-8000-00000000000a", exp: 4e9, role: "authenticated" };
  const token = `${part({ alg: "HS256", typ: "JWT" })}.${part(claims)}.${part({ no: "signature" })}`;
  const session = { access_token: token, refresh_token: "x", expires_at: 4e9, token_type: "bearer", user: {} };
  const name = "sb-project-auth-token";
  jar.set(name, { name, value: `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}` });
  const fetched = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 401 }));
  expect(await currentUser()).toBeNull();
  expect(fetched).toHaveBeenCalled(); // it asked Supabase instead of believing the cookie
  fetched.mockRestore();
});
