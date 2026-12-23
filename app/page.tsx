import Link from "next/link";
import { BoxLink } from "@/components/BoxLinks";
import { Example } from "@/components/Example";
import { Lens } from "@/components/Lens";
import { Pill } from "@/components/Pill";
import { ScanButton } from "@/components/ScanPopup";
import { Shell } from "@/components/Shell";
import { Story } from "@/components/Story";
import { explain } from "@/lib/facts";
import type { Match } from "@/lib/match";
import { DOCTOR_FIRST, NOT_SURE } from "@/lib/messages";

const halves = (left: string, right: string) =>
  `linear-gradient(90deg,${left} 50%,${right} 50%)`;

/** The medicine drawn on this page. It is not a real product. */
const SAMPLE: Match = {
  id: 0,
  brand: "Paracetamol 650 mg Tablet",
  manufacturer: "",
  salts: [{ name: "paracetamol", strength: "650mg" }],
  maybeIncomplete: false,
};

export default function Home() {
  return (
    <Shell>
      <header className="hero">
        <Pill depth={0.28} angle={38} fill={halves("var(--teal)", "#fff")} style={{ left: -34, top: "62%", width: 120, height: 54 }} />
        <Pill depth={-0.22} angle={0} fill="var(--sun)" style={{ right: "4%", top: "3%", width: 74, height: 74 }} />
        <Pill depth={0.5} angle={-24} fill={halves("#e83f6f", "var(--sun)")} style={{ left: "43%", bottom: "5%", width: 96, height: 44 }} />
        <div className="wrap">
          <div>
            <h1>What is this medicine for?</h1>
            <p>Photograph a strip, tube or bottle. Read what it treats in plain words.</p>
            <div className="acts">
              <ScanButton />
              <Example match={SAMPLE} details={explain(SAMPLE)} />
            </div>
            <div className="more">
              <a href="#how">See how it works</a>
              <BoxLink>Open my box</BoxLink>
            </div>
          </div>
          <Lens />
        </div>
      </header>

      <Story />

      <section className="safe" id="safe">
        <div className="wrap">
          <h2>It knows when to stop</h2>
          <dl>
            <div>
              <dt>It never tells you how many to take</dt>
              <dd>No pill counts and no times of day. {DOCTOR_FIRST}</dd>
            </div>
            <div>
              <dt>It never guesses</dt>
              <dd>If none of the matches is yours, it says &ldquo;{NOT_SURE}&rdquo;</dd>
            </div>
            <div>
              <dt>No pharmacist has checked it</dt>
              <dd>
                The facts come from official medicine labels. Always ask a doctor or pharmacist
                before you take a medicine.
              </dd>
            </div>
            <div>
              <dt>We do not keep your full photo</dt>
              <dd>
                Google&apos;s Gemini reads it, so photograph only the medicine.{" "}
                <Link href="/privacy">Read what we keep</Link>
              </dd>
            </div>
          </dl>
        </div>
      </section>
    </Shell>
  );
}
