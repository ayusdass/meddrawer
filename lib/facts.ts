import { z } from "zod";
import data from "@/data/salts.json";
import { sameSalt, type Salt } from "./salt";

export const SaltFacts = z.object({
  name: z.string().min(1),
  uses: z.array(z.string()).min(1),
  sideEffects: z.array(z.string()),
  warnings: z.array(z.string()),
  foodTiming: z.enum(["before", "after", "either", "ask"]),
  prescriptionOnly: z.boolean(),
  sourceUrl: z.url(),
  /** True only after a pharmacist has checked the row. */
  reviewed: z.boolean(),
});
export type SaltFacts = z.infer<typeof SaltFacts>;

const SALTS = SaltFacts.array().parse(data);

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
