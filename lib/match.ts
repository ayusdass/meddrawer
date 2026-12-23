import type { Db } from "./db";
import { sameStrength, type Salt } from "./salt";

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

const COLUMNS = `id, brand, manufacturer, salts, maybe_incomplete as "maybeIncomplete"`;

/** Checks a brand against the salts printed on the strip. Null means it cannot be this medicine. */
function checkSalts(candidate: Match, printed: Salt[]): Match | null {
  if (!printed.length) return candidate;

  const agrees = candidate.salts.every((salt) =>
    printed.some((p) => p.name === salt.name && sameStrength(p.strength, salt.strength)),
  );
  if (!agrees) return null;

  const hasExtra = printed.some((p) => !candidate.salts.some((salt) => salt.name === p.name));
  if (hasExtra && !candidate.maybeIncomplete) return null;

  return {
    ...candidate,
    salts: hasExtra ? printed : candidate.salts,
    maybeIncomplete: false,
  };
}

export async function findMatches(db: Db, read: StripRead): Promise<Match[]> {
  if (!read.brand) return [];
  // `%` uses the trigram index at its default 0.3; the similarity check then applies our own limit.
  const { rows } = await db.query<Match>(
    `select ${COLUMNS} from medicines
     where lower(brand) % lower($1) and similarity(lower(brand), lower($1)) >= $2
     order by similarity(lower(brand), lower($1)) desc, id`,
    [read.brand, MIN_SIMILARITY],
  );
  return rows
    .map((row) => checkSalts(row, read.salts))
    .filter((match) => match !== null)
    .slice(0, MAX_MATCHES);
}

/** For a typed name, which is often only the start of the brand ("dolo"). */
export async function searchByName(db: Db, text: string): Promise<Match[]> {
  const { rows } = await db.query<Match>(
    `select ${COLUMNS} from medicines
     where lower($1) <% lower(brand)
     order by word_similarity(lower($1), lower(brand)) desc, similarity(lower(brand), lower($1)) desc, id
     limit $2`,
    [text, MAX_MATCHES],
  );
  return rows;
}
