import { z } from "zod";
import data from "@/data/salts.json";
import { formOf, type Form } from "./form";
import type { Match } from "./match";
import { sameSalt, type Salt } from "./salt";

export const SaltFacts = z.object({
  name: z.string().min(1),
  uses: z.array(z.string()).min(1),
  sideEffects: z.array(z.string()),
  warnings: z.array(z.string()),
  foodTiming: z.enum(["before", "after", "either", "ask"]),
  prescriptionOnly: z.boolean(),
  /** What the row is about. The same salt can need different facts as a tablet and as a cream. */
  form: z.enum(["mouth", "injection", "skin", "eye", "nose", "inhaler"]).default("mouth"),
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

/** Facts for one medicine, from the rows written for its own form. `extra` was only on the strip. */
export function explain(
  medicine: Pick<Match, "brand" | "salts">,
  extra: Salt[] = [],
): ReturnType<typeof factsFor> & { form: Form } {
  const form = formOf(medicine);
  const rows = SALTS.filter((row) => row.form === form);
  const details = factsFor([...medicine.salts, ...extra], rows);
  // Some gels are swallowed, and some sprays act on the whole body. Without one known
  // ingredient for that place, do not say where it goes.
  const known = details.facts.length > 0 || form === "mouth" || form === "injection";
  return { form: known ? form : "other", ...details };
}
