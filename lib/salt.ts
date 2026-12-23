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
  ["paracetamol/acetaminophen", "paracetamol"],
  ["rifampin", "rifampicin"],
  ["sulphamethoxazole", "sulfamethoxazole"],
]);

// A strength is "(anything starting with a digit)" or a trailing number with a known unit.
const STRENGTH = /\s*(?:\(\s*(\d[^)]*)\)|(?<![\d.,])(\d[\d.,]*\s*(?:(?:mcg|mg|gm|g|iu)\b|%).*))$/;

export function parseSalt(raw: string): Salt | null {
  // The dataset writes an unknown strength as "(NA)".
  const text = raw.trim().toLowerCase().replace(/\s*\(na\)$/, "");
  const found = text.match(STRENGTH);
  const name = text
    .slice(0, found?.index)
    .replace(/\s+(ip|bp|usp)$/, "") // pharmacopoeia mark, not part of the name
    .split(/\s+/)
    .map((word) => ALIASES.get(word) ?? word)
    .join(" ");
  if (!name) return null;
  const strength = found?.[1] ?? found?.[2];
  return { name, strength: strength?.replace(/[\s,]/g, "").replace(/gm\b/g, "g") ?? null };
}

// Words for the form a salt comes in. Steroid esters (valerate, propionate) are left out:
// they change how strong the medicine is.
const FORMS = new Set(
  `hydrochloride dihydrochloride hcl hydrobromide sodium potassium calcium magnesium
   maleate succinate tartrate fumarate citrate phosphate sulphate sulfate
   besylate besilate mesylate mesilate
   anhydrous hemihydrate monohydrate dihydrate trihydrate sesquihydrate`.split(/\s+/),
);

/** A form that only one side states is not a conflict. Two different forms are. */
export function sameSalt(a: string, b: string): boolean {
  if (a === b) return true;
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  return (
    long.startsWith(`${short} `) &&
    long.slice(short.length + 1).split(" ").every((word) => FORMS.has(word))
  );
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
