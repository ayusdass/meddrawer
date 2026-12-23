import type { Match } from "./match";

export type Form = "mouth" | "injection" | "skin" | "other";

const INJECTION = /\b(?:injection|infusion|vaccine)\b/;
const NOT_SWALLOWED =
  /\b(?:eye|ear|nasal|vaginal|rectal|topical|oph?thalmic|inhaler|nebuli[sz]er|respules?|paste|gargle|mouth ?wash)\b/;
const SWALLOWED =
  /\b(?:tablets?|capsules?|syrup|suspension|oral|sachets?|granules|lozenges?|expectorant|linctus|elixir|softgels?)\b/;

const SKIN =
  /\b(?:cream|ointment|gel|lotion|emulgel|soap|shampoo|dusting powder|face wash|body wash|scalp|topical)\b/;
// Hair solutions, sprays and foams rarely say what they are for.
const SKIN_SALT = /minoxidil/;
// "Candid-V Gel" is vaginal. "V Bec Lotion" is not.
const NOT_SKIN = /\b(?:eye|ear|nasal|vaginal|rectal|dental|oph?thalmic|mouth)\b|[\s-]v\d?\b/;
// In a gel or cream these mean acidity, mouth ulcers, piles or hormones.
const NOT_SKIN_SALT =
  /simethicone|magaldrate|almagate|aluminium hydroxide|oxetacaine|choline salicylate|dobesilate|nifedipine|diltiazem|nitroglycerin|phenylephrine|chlorpheniramine|estradiol|estriol|progesterone/;
// Harmless on the skin alone, but together they make gels for the gums, or creams for piles.
const NOT_SKIN_PAIRS = [
  ["chlorhexidine", "metronidazole"],
  ["chlorhexidine", "ornidazole"],
  ["chlorhexidine", "lidocaine"],
  ["lidocaine", "metronidazole"],
];

/** How a medicine is given, from its name and salts. When that is unclear, it is "other". */
export function formOf({ brand, salts }: Pick<Match, "brand" | "salts">): Form {
  const name = brand.toLowerCase();
  const names = salts.map((salt) => salt.name).join("\n");
  if (INJECTION.test(name)) return "injection";
  if (SWALLOWED.test(name) && !NOT_SWALLOWED.test(name)) return "mouth";
  const forSkin =
    (SKIN.test(name) || SKIN_SALT.test(names)) &&
    !NOT_SKIN.test(name) &&
    !NOT_SKIN_SALT.test(names) &&
    !NOT_SKIN_PAIRS.some((pair) => pair.every((salt) => names.includes(salt)));
  return forSkin ? "skin" : "other";
}
