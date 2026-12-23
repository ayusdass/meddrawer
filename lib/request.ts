import { WENT_WRONG } from "./messages";

/** An error whose text is meant for the person using the app. */
export class Shown extends Error {
  constructor(
    message: string,
    readonly typeInstead = false,
  ) {
    super(message);
  }
}

export async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const body = await response.json();
  if (!response.ok) throw new Shown(body.error ?? WENT_WRONG, response.status === 429);
  return body;
}

export const messageOf = (error: unknown) => (error instanceof Shown ? error.message : WENT_WRONG);
