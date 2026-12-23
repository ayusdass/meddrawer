import "server-only";

/** Reads a server setting. The error names the setting, so the log can say which one is missing. */
export function env(name: string): string {
  const value = process.env[name];
  if (!value) throw Object.assign(new Error(`${name} is not set`), { name: `Missing ${name}` });
  return value;
}
