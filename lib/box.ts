import type { BoxItem } from "./account";
import { sameSalt } from "./salt";

/** A box item with what the page needs to show it. */
export type BoxEntry = BoxItem & { uses: string[] };
export type ExpiryState = "expired" | "soon" | "ok" | "unknown";

const SOON_MONTHS = 3;

/** A medicine is good until the end of its expiry month. */
export function expiryState(expiry: string | null, today = new Date()): ExpiryState {
  if (!expiry) return "unknown";
  const [year, month] = expiry.split("-").map(Number);
  const left = (year - today.getFullYear()) * 12 + month - (today.getMonth() + 1);
  if (left < 0) return "expired";
  return left <= SOON_MONTHS ? "soon" : "ok";
}

// What people type, and the words our facts use for it.
const EVERYDAY: Record<string, string[]> = {
  acidity: ["acid reflux", "heartburn"],
  allergy: ["allerg"],
  allergies: ["allerg"],
  "blocked nose": ["blocked nose", "a blocked, runny"],
  bp: ["blood pressure"],
  burn: ["burns"], // not heartburn, or burning eyes
  cold: ["runny nose", "blocked nose"],
  "dry eyes": ["dry eyes", "dry, burning eyes"],
  gas: ["bloating"],
  "hay fever": ["hay"],
  itching: ["itch"],
  pimples: ["acne"],
  sugar: ["diabetes"],
  "typhoid fever": ["typhoid"],
};

/** True when the medicine's name, ingredients or listed uses contain the text. It never ranks. */
export function listedFor({ medicine, uses }: BoxEntry, text: string): boolean {
  const wanted = text.trim().toLowerCase();
  const listed = [
    medicine.brand,
    ...medicine.salts.map((salt) => salt.name),
    ...uses.filter((use) => !use.startsWith("The US label")),
  ]
    .join("\n")
    .toLowerCase()
    // Neither is what someone with a fever is looking for.
    .replace(/\b(typhoid|hay) fever/g, "$1");
  return (EVERYDAY[wanted] ?? [wanted]).some((word) => listed.includes(word));
}

/** Ingredients that are in two or more different medicines. Taking both could be too much. */
export function sharedSalts(box: BoxEntry[]): { salt: string; brands: string[] }[] {
  const groups: { salt: string; brands: string[] }[] = [];
  for (const { medicine } of box) {
    for (const { name } of medicine.salts) {
      const group = groups.find(({ salt }) => sameSalt(salt, name));
      if (!group) groups.push({ salt: name, brands: [medicine.brand] });
      else if (!group.brands.includes(medicine.brand)) group.brands.push(medicine.brand);
    }
  }
  return groups.filter(({ brands }) => brands.length > 1);
}
