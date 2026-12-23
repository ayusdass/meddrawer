import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { env } from "./env";

function sign(id: string): string {
  return createHmac("sha256", env("COOKIE_SECRET")).update(id).digest("base64url");
}

/** Cookie value for a new guest: a random id and its signature. */
export function newGuest(): string {
  const id = randomUUID();
  return `${id}.${sign(id)}`;
}

/** The guest's id, or null when the cookie is missing or was edited. */
export function guestId(cookie: string | undefined): string | null {
  const [id, signature] = cookie?.split(".") ?? [];
  if (!id || !signature) return null;
  const given = Buffer.from(signature);
  const expected = Buffer.from(sign(id));
  return given.length === expected.length && timingSafeEqual(given, expected) ? id : null;
}
