import type { Match } from "@/lib/match";
import { KindIcon } from "./KindIcon";

type Props = { name: string | null; matches: Match[]; onChoose: (match: Match) => void; onNone: () => void };

export function Confirm({ name, matches, onChoose, onNone }: Props) {
  return (
    <div className="in-up">
      <h3>Which one is yours?</h3>
      {name && (
        <p className="note">
          Your medicine says: <strong>{name}</strong>
        </p>
      )}
      <div className="opts">
        {matches.map((match) => (
          <button key={match.id} type="button" onClick={() => onChoose(match)}>
            <KindIcon brand={match.brand} />
            <span className="what">
              {match.brand}
              <span>
                {match.salts.map(({ name, strength }) => [name, strength].filter(Boolean).join(" ")).join(" + ")}
              </span>
              <span>{match.manufacturer}</span>
            </span>
          </button>
        ))}
        <button type="button" onClick={onNone}>
          None of these
        </button>
      </div>
      <p>
        Check the name and the strength before you choose.
        {!name && " Not here? Go back and type more of the name, such as syrup or 500."}
      </p>
    </div>
  );
}
