import Link from "next/link";
import { BoxLink } from "@/components/BoxLinks";
import { Lens } from "@/components/Lens";
import { Pill } from "@/components/Pill";
import { PopupButton } from "@/components/Popups";
import { Shell } from "@/components/Shell";
import { Story } from "@/components/Story";
import { DOCTOR_FIRST, NOT_SURE } from "@/lib/messages";

const halves = (left: string, right: string) =>
  `linear-gradient(90deg,${left} 50%,${right} 50%)`;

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
            <p>Photograph the strip. Read what it treats in plain words.</p>
            <div className="acts">
              <PopupButton opens="scan" className="btn">Try a scan</PopupButton>
              <PopupButton opens="how" className="btn line">See how it works</PopupButton>
              <BoxLink className="btn line">Open my box</BoxLink>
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
                The facts come from official US medicine labels. Always ask a doctor or pharmacist
                before you take a medicine.
              </dd>
            </div>
            <div>
              <dt>We do not keep your full photo</dt>
              <dd>
                Google&apos;s Gemini reads it, so photograph only the strip.{" "}
                <Link href="/privacy">Read what we keep</Link>
              </dd>
            </div>
          </dl>
          <footer>This is not medical advice.</footer>
        </div>
      </section>
    </Shell>
  );
}
