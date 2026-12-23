import { z } from "zod";
import data from "@/data/salts.json";
import { formOf } from "./form";
import { sameSalt, type Salt } from "./salt";

export const SaltFacts = z.object({
  name: z.string().min(1),
  uses: z.array(z.string()).min(1),
  sideEffects: z.array(z.string()),
  warnings: z.array(z.string()),
  foodTiming: z.enum(["before", "after", "either", "ask"]),
  prescriptionOnly: z.boolean(),
  /** True when the row is about the injection. All others are about medicines taken by mouth. */
  injection: z.boolean().optional(),
  sourceUrl: z.url(),
  /** True only after a pharmacist has checked the row. */
  reviewed: z.boolean(),
});
export type SaltFacts = z.infer<typeof SaltFacts>;

const SALTS = SaltFacts.array().parse(data);

/** Facts about a tablet are wrong for a cream, so only rows for the same form are used. */
export function rowsFor(brand: string): SaltFacts[] {
  const form = formOf(brand);
  if (form === "other") return [];
  return SALTS.filter((row) => Boolean(row.injection) === (form === "injection"));
}

export function factsFor(
  salts: Salt[],
  rows: SaltFacts[] = SALTS,
): { facts: SaltFacts[]; unknown: string[]; foodTiming: SaltFacts["foodTiming"] } {
  const facts: SaltFacts[] = [];
  const unknown: string[] = [];
  for (const { name } of salts) {
    const row = rows.find((r) => sameSalt(r.name, name));
    if (!row) unknown.push(name);
    else facts.push(row.reviewed ? row : { ...row, foodTiming: "ask" });
  }
  const timings = new Set(facts.map((f) => f.foodTiming));
  const [timing] = timings;
  return { facts, unknown, foodTiming: !unknown.length && timings.size === 1 ? timing : "ask" };
}
