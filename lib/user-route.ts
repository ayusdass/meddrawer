import "server-only";
import type { NextRequest } from "next/server";
import { asUser } from "./account";
import { route } from "./api";
import { getDb, type Tx } from "./db";
import { NOT_CLEAR, NOT_FOUND, SIGN_IN_FIRST, WENT_WRONG } from "./messages";
import { sameOrigin } from "./origin";
import { currentUser, type User } from "./session";

const MAX_UPLOAD = 1024 * 1024; // our own page sends about 30 KB

export type WithId = { params: Promise<{ id: string }> };

export const PRIVATE = { "cache-control": "private, no-store" };
export const fail = (error: string, status: number) => Response.json({ error }, { status });
export const done = (found: boolean) => (found ? Response.json({}) : fail(NOT_FOUND, 404));

type Run = <T>(work: (tx: Tx) => Promise<T>) => Promise<T>;

/** A route for signed-in people. `mine` runs queries that can only reach this person's rows. */
export function userRoute<Rest extends unknown[]>(
  name: string,
  handler: (request: NextRequest, mine: Run, user: User, ...rest: Rest) => Promise<Response>,
) {
  return route(name, async (request: NextRequest, ...rest: Rest) => {
    if (request.method !== "GET" && !sameOrigin(request)) return fail(WENT_WRONG, 403);
    if (Number(request.headers.get("content-length")) > MAX_UPLOAD) return fail(NOT_CLEAR, 413);
    const user = await currentUser();
    if (!user) return fail(SIGN_IN_FIRST, 401);
    return handler(request, (work) => asUser(getDb(), user.id, work), user, ...rest);
  });
}

/** A route about one item. Something that is not an id is simply not found. */
export function itemRoute(
  name: string,
  handler: (request: NextRequest, mine: Run, id: string) => Promise<Response>,
) {
  return userRoute(name, async (request, mine, _user, { params }: WithId) => {
    const { id } = await params;
    return /^[0-9a-f-]{36}$/.test(id) ? handler(request, mine, id) : fail(NOT_FOUND, 404);
  });
}

export const showPhoto = (photo: Buffer | null) =>
  photo
    ? new Response(new Uint8Array(photo), { headers: { ...PRIVATE, "content-type": "image/jpeg" } })
    : fail(NOT_FOUND, 404);
