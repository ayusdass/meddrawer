export type Form = "mouth" | "injection" | "other";

const INJECTION = /\b(?:injection|infusion|vaccine)\b/;
const NOT_SWALLOWED =
  /\b(?:eye|ear|nasal|vaginal|rectal|topical|oph?thalmic|inhaler|nebuli[sz]er|respules?|paste|gargle|mouth ?wash)\b/;
const SWALLOWED =
  /\b(?:tablets?|capsules?|syrup|suspension|oral|sachets?|granules|lozenges?|expectorant|linctus|elixir|softgels?)\b/;

/** How a medicine is given, from its name in our list. Unclear names are never "mouth". */
export function formOf(brand: string): Form {
  const name = brand.toLowerCase();
  if (INJECTION.test(name)) return "injection";
  return SWALLOWED.test(name) && !NOT_SWALLOWED.test(name) ? "mouth" : "other";
}
