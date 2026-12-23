export type Kind = "tablet" | "cream" | "drops" | "bottle" | "inhaler" | "injection";

// The first that fits wins: "Injection for Suspension" is an injection.
const KINDS: [Kind, RegExp][] = [
  ["injection", /\b(?:injection|infusion|vaccine)\b/i],
  ["inhaler", /\b(?:inhaler|respules?|(?:rota|trans|respi)caps?)\b/i],
  ["tablet", /\b(?:tablets?|capsules?|softgels?|kidtab)\b/i],
  ["drops", /\bdrops?\b/i],
  ["cream", /\b(?:cream|ointment|(?:emul)?gel)\b/i],
  ["bottle", /\b(?:syrup|suspension|solution|liquid|lotion|spray|shampoo|expectorant|linctus)\b/i],
];

/** What a medicine looks like, from its name, to choose a picture. How it is used is for `formOf`. */
export const kindOf = (brand: string): Kind | null =>
  KINDS.find(([, pattern]) => pattern.test(brand))?.[0] ?? null;
