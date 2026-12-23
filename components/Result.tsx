import type { SaltFacts, explain } from "@/lib/facts";
import type { Form } from "@/lib/form";
import type { Match } from "@/lib/match";
import { DOCTOR_FIRST, MAYBE_INCOMPLETE, NOT_REVIEWED } from "@/lib/messages";
import { sameSalt } from "@/lib/salt";
import { sourceName } from "@/lib/source";
import { KindIcon } from "./KindIcon";
import { SaveToBox } from "./SaveToBox";

export type Details = ReturnType<typeof explain>;

const FOOD: Record<SaltFacts["foodTiming"], string> = {
  before: "Usually taken before food",
  after: "Usually taken after food",
  either: "Usually taken before or after food",
  ask: "Ask your pharmacist whether to take it before or after food",
};

/** Food advice makes no sense for these. */
const NOT_BY_MOUTH: Record<Exclude<Form, "mouth">, string> = {
  injection: "This is an injection. Ask your doctor or pharmacist about it",
  skin: "This goes on the skin. Do not swallow it, and keep it out of your eyes",
  eye: "This is for the eye, or the ear if the pack says so. Do not swallow it",
  nose: "This goes in the nose. Do not swallow it, and keep it out of your eyes",
  inhaler: "You breathe this in. Ask your pharmacist to show you how",
  other: "We cannot explain this kind of medicine yet. Ask your pharmacist about it",
};

function Expiry({ expiry }: { expiry: string }) {
  const [year, month] = expiry.split("-");
  const now = new Date();
  const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  return expiry < thisMonth ? (
    <p className="note">
      <strong className="expired">
        Expired {month}/{year}. Do not use
      </strong>
    </p>
  ) : (
    <p className="note">
      Expires {month}/{year}
    </p>
  );
}

function List({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div>
      <dt>{title}</dt>
      <dd>
        <ul>
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </dd>
    </div>
  );
}

type Props = {
  match: Match;
  expiry: string | null;
  details: Details;
  /** For a new scan, what to save with it. Left out for a medicine that is already in the box. */
  save?: { photo: Blob | null };
};

export function Result({ match, expiry, details, save }: Props) {
  const title = (name: string) => {
    const strength = match.salts.find((salt) => sameSalt(salt.name, name))?.strength;
    return strength ? `${name} ${strength}` : name;
  };
  const several = details.facts.length + details.unknown.length > 1;
  return (
    <div className="result">
      <h3>
        <KindIcon brand={match.brand} />
        {match.brand}
      </h3>
      {expiry && <Expiry expiry={expiry} />}
      <section className="answer">
        <h4>What it is for</h4>
        {details.facts.map((salt) => (
          <div key={salt.name}>
            {several && <h5>{salt.name}</h5>}
            <ul>
              {salt.uses.map((use) => (
                <li key={use}>{use}</li>
              ))}
            </ul>
          </div>
        ))}
        {details.unknown.map((name) => (
          <div key={name}>
            <h5>{title(name)}</h5>
            <p>Ask your pharmacist about this ingredient.</p>
          </div>
        ))}
      </section>
      <p className="food">
        {details.form === "mouth" ? FOOD[details.foodTiming] : NOT_BY_MOUTH[details.form]}
      </p>
      {match.maybeIncomplete && <p className="note alert">{MAYBE_INCOMPLETE}</p>}
      {details.facts.some((salt) => !salt.reviewed) && <p className="note fine">{NOT_REVIEWED}</p>}
      {details.facts.map((salt) => (
        <div className="salt" key={salt.name}>
          <h4>{title(salt.name)}</h4>
          <dl>
            <List title="Common side effects" items={salt.sideEffects} />
            <List title="Warnings" items={salt.warnings} />
          </dl>
          <a href={salt.sourceUrl} target="_blank" rel="noreferrer">
            Read the official {sourceName(salt.sourceUrl)} for {salt.name}
          </a>
        </div>
      ))}
      <div className="salt">
        {details.facts.some((salt) => salt.prescriptionOnly) && (
          <p>Do not reuse leftovers without asking a doctor.</p>
        )}
        <p>{DOCTOR_FIRST}</p>
      </div>
      {save && <SaveToBox key={match.id} match={match} expiry={expiry} photo={save.photo} />}
    </div>
  );
}
