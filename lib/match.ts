import type { Tx } from "./db";
import { isPartial, sameSalt, sameStrength, type Salt } from "./salt";

/** What was read off the strip. `expiry` is YYYY-MM. */
export type StripRead = {
  readable: boolean;
  brand: string | null;
  salts: Salt[];
  expiry: string | null;
};

export type Match = {
  id: number;
  brand: string;
  manufacturer: string;
  salts: Salt[];
  maybeIncomplete: boolean;
};

const MAX_MATCHES = 3;
const MIN_SIMILARITY = 0.35;

// Bounds the work for a word like "tablet", which is in 150,000 brands. Real names match under 2,000.
const MAX_CANDIDATES = 5000;

// `%` compares whole names. `<%` finds a short name inside a longer one ("Crocin").
// Both use the trigram index; the similarity check then applies our own limit to `%`.
// similarity() returns a real, so without the cast a score of exactly 0.35 would fail.
const WHOLE_NAME = `(lower(brand) % lower($1) and similarity(lower(brand), lower($1)) >= ${MIN_SIMILARITY}::real)`;
const NAME_INSIDE = `lower($1) <% lower(brand)`;

// "dolo" most likely means "Dolo 650 Tablet", not "Dolo Drops" or "Dolo-T Tablet".
const LIKELY = `starts_with(lower(brand), lower($1) || ' ') desc, brand ~* '\\y(tablet|capsule)' desc,`;

const COLUMNS = `id, brand, manufacturer, salts, maybe_incomplete as "maybeIncomplete"`;

async function rankBrands(db: Tx, text: string, where: string, limit: number, first = ""): Promise<Match[]> {
  const { rows } = await db.query<Match>(
    `select ${COLUMNS}
     from (select * from medicines where ${where} limit ${MAX_CANDIDATES}) candidates
     order by word_similarity(lower($1), lower(brand)) desc, ${first} similarity(lower(brand), lower($1)) desc, id
     limit $2`,
    [text, limit],
  );
  return rows;
}

/** Checks a brand against the salts printed on the strip. Null means it cannot be this medicine. */
function checkSalts(candidate: Match, printed: Salt[]): Match | null {
  if (!printed.length) return candidate;

  const agrees = candidate.salts.every((salt) =>
    printed.some((p) => sameSalt(p.name, salt.name) && sameStrength(p.strength, salt.strength)),
  );
  if (!agrees) return null;

  const extra = printed.filter((p) => !candidate.salts.some((salt) => sameSalt(salt.name, p.name)));
  if (extra.length && !candidate.maybeIncomplete) return null;

  return {
    ...candidate,
    salts: [
      ...candidate.salts,
      // "1" torn from "15mg" must not be shown as the strength.
      ...extra.map((salt) => (isPartial(salt.strength) ? { ...salt, strength: null } : salt)),
    ],
    maybeIncomplete: false,
  };
}

export async function findMatches(db: Tx, read: StripRead): Promise<Match[]> {
  if (!read.brand) return [];
  const brands = await rankBrands(db, read.brand, `${WHOLE_NAME} or ${NAME_INSIDE}`, MAX_CANDIDATES);
  return brands
    .map((brand) => checkSalts(brand, read.salts))
    .filter((match) => match !== null)
    .slice(0, MAX_MATCHES);
}

/** For a typed name, which is often only the start of the brand ("dolo"). */
export function searchByName(db: Tx, text: string): Promise<Match[]> {
  return rankBrands(db, text, NAME_INSIDE, MAX_MATCHES, LIKELY);
}

export async function medicineById(db: Tx, id: number): Promise<Match | null> {
  const { rows } = await db.query<Match>(`select ${COLUMNS} from medicines where id = $1`, [id]);
  return rows[0] ?? null;
}
