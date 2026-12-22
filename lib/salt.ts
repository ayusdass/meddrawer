export type Salt = { name: string; strength: string | null };

// Spelling and regional variants, one word each. Never map one salt form to another.
const ALIASES = new Map([
  ["acetaminophen", "paracetamol"],
  ["albuterol", "salbutamol"],
  ["amoxycillin", "amoxicillin"],
  ["beclomethasone", "beclometasone"],
  ["cephalexin", "cefalexin"],
  ["frusemide", "furosemide"],
  ["glyburide", "glibenclamide"],
  ["lignocaine", "lidocaine"],
  ["rifampin", "rifampicin"],
  ["sulphamethoxazole", "sulfamethoxazole"],
]);

// A strength is "(anything starting with a digit)" or a trailing number with a known unit.
const STRENGTH = /\s*(?:\(\s*(\d[^)]*)\)|(?<![\d.,])(\d[\d.,]*\s*(?:(?:mcg|mg|g|iu)\b|%).*))$/;

export function parseSalt(raw: string): Salt | null {
  const text = raw.trim().toLowerCase();
  const found = text.match(STRENGTH);
  const name = text
    .slice(0, found?.index)
    .replace(/\s+(ip|bp|usp)$/, "") // pharmacopoeia mark, not part of the name
    .split(/\s+/)
    .map((word) => ALIASES.get(word) ?? word)
    .join(" ");
  if (!name) return null;
  const strength = found?.[1] ?? found?.[2];
  return { name, strength: strength?.replace(/[\s,]/g, "") ?? null };
}

const MICROGRAMS: Record<string, number> = { g: 1e6, mg: 1e3, mcg: 1 };

function inMicrograms(strength: string): string {
  return strength.replace(/^([\d.]+)(mcg|mg|g)\b/, (_, n, unit) =>
    `${Number((n * MICROGRAMS[unit]).toFixed(3))}mcg`,
  );
}

/** An unreadable strength is not a conflict, so null matches anything. */
export function sameStrength(a: string | null, b: string | null): boolean {
  return a === null || b === null || inMicrograms(a) === inMicrograms(b);
}
