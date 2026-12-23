import type { NextRequest } from "next/server";
import { WENT_WRONG } from "./messages";

/** The kind of error only. Its message can hold SQL, strip text or a key. */
export function errorType(error: unknown): string {
  if (!(error instanceof Error)) return "unknown";
  const { code, status } = error as { code?: unknown; status?: unknown };
  return [error.name, code ?? status].filter(Boolean).join(" ");
}

/** Wraps an API route: one safe log line per request, and no error details for the visitor. */
export function route<Rest extends unknown[]>(
  name: string,
  handler: (request: NextRequest, ...rest: Rest) => Promise<Response>,
) {
  return async (request: NextRequest, ...rest: Rest): Promise<Response> => {
    let response: Response;
    let error: string | undefined;
    try {
      response = await handler(request, ...rest);
    } catch (thrown) {
      error = errorType(thrown);
      response = Response.json({ error: WENT_WRONG }, { status: 500 });
    }
    const time = new Date().toISOString();
    console.log(JSON.stringify({ time, route: name, status: response.status, error }));
    return response;
  };
}
