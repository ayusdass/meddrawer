import type { Match } from "./match";

export type Form = "mouth" | "injection" | "skin" | "eye" | "nose" | "inhaler" | "other";

const INJECTION = /\b(?:injection|infusion|vaccine)\b/;
const NOT_SWALLOWED =
  /\b(?:eye|ear|nasal|vaginal|rectal|topical|oph?thalmic|inhaler|nebuli[sz]er|respules?|paste|gargle|mouth ?wash)\b/;
const SWALLOWED =
  /\b(?:tablets?|capsules?|syrup|suspension|oral|sachets?|granules|lozenges?|expectorant|linctus|elixir|softgels?)\b/;

// Eye/ear drops count as eye drops. Drops only for the ear stay "other".
const PLACES: [Form, RegExp][] = [
  ["eye", /\b(?:eye|oph?thalmic|tears?)\b/],
  ["nose", /\b(?:nasal|nose)\b/],
  ["inhaler", /\b(?:inhaler|respules?|rotacaps?|transcaps?|respicaps?|nebuli[sz]er|respirator|inhalation)\b/],
];
const PILL = /\b(?:tablets?|capsules?|syrup|softgels?)\b/;

// Children's drops. These salts are never made as eye, ear or nose drops.
const DROPS = /\bdrops?\b/;
const MOUTH_DROPS =
  /paracetamol|dicyclomine|simethicone|ondansetron|ambroxol|cyproheptadine|domperidone|amoxicillin|hydroxyzine|cefpodoxime|cefalexin|cefixime|cefadroxil|cefaclor|nimesulide/;

const SKIN =
  /\b(?:cream|ointment|gel|lotion|emulgel|soap|shampoo|dusting powder|face wash|body wash|scalp|topical)\b/;
// Hair solutions and antiseptics rarely say where they go.
const SKIN_SALT = /minoxidil|povidone iodine/;
// "Candid-V Gel" is vaginal. "V Bec Lotion" is not.
const NOT_SKIN = /\b(?:\w*gargl\w*|mouth ?wash|pessar(?:y|ies)|douche|lozenges?|eye|ear|nasal|vaginal|rectal|dental|oph?thalmic|mouth)\b|[\s-]v\d?\b/;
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
  const place = PLACES.find(([, pattern]) => pattern.test(name))?.[0];
  // "Eye Care Tablet" is swallowed, but it is safer to ask.
  if (place) return PILL.test(name) ? "other" : place;
  if (SWALLOWED.test(name) && !NOT_SWALLOWED.test(name)) return "mouth";
  if (DROPS.test(name) && MOUTH_DROPS.test(names) && !NOT_SWALLOWED.test(name)) return "mouth";
  const forSkin =
    (SKIN.test(name) || SKIN_SALT.test(names)) &&
    !NOT_SKIN.test(name) &&
    !NOT_SKIN_SALT.test(names) &&
    !NOT_SKIN_PAIRS.some((pair) => pair.every((salt) => names.includes(salt)));
  return forSkin ? "skin" : "other";
}
