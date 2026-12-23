import Link from "next/link";
import { AccountButton, AccountProvider } from "@/components/Account";
import { Box } from "@/components/Box";
import { HowItWorks } from "@/components/HowItWorks";
import { Lens } from "@/components/Lens";
import { Pill } from "@/components/Pill";
import { Scanner } from "@/components/Scanner";
import { BRAND } from "@/lib/brand";
import { DOCTOR_FIRST, NOT_SURE } from "@/lib/messages";

const halves = (left: string, right: string) =>
  `linear-gradient(90deg,${left} 50%,${right} 50%)`;

export default function Home() {
  return (
    <AccountProvider>
      <a className="skip" href="#try">
        Skip to the scanner
      </a>
      <nav className="nav glass" aria-label="Main">
        <b>{BRAND}</b>
        <a href="#how">How it works</a>
        <a href="#safe">Safety</a>
        <AccountButton />
        <a className="btn" href="#try">
          Try a scan
        </a>
      </nav>
      <main>
        <header className="hero">
          <Pill depth={0.28} angle={38} fill={halves("var(--teal)", "#fff")} style={{ left: -34, top: "62%", width: 120, height: 54 }} />
          <Pill depth={-0.22} angle={0} fill="var(--sun)" style={{ right: "4%", top: "3%", width: 74, height: 74 }} />
          <Pill depth={0.5} angle={-24} fill={halves("#e83f6f", "var(--sun)")} style={{ left: "43%", bottom: "5%", width: 96, height: 44 }} />
          <div className="wrap">
            <div>
              <h1>What is this medicine for?</h1>
              <p>Photograph the strip. Read what it treats in plain words.</p>
              <div className="acts">
                <a className="btn" href="#try">
                  Try a scan
                </a>
                <a className="btn line" href="#how">
                  See how it works
                </a>
              </div>
            </div>
            <Lens />
          </div>
        </header>

        <HowItWorks />

        <section className="try" id="try">
          <div className="wrap">
            <div className="top">
              <h2>Scan your strip</h2>
              <p>Fill the photo with the side that shows the medicine&apos;s name.</p>
            </div>
            <Scanner />
          </div>
        </section>

        <Box />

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
                  The facts come from official US medicine labels, written in simpler words. Always
                  ask a doctor or pharmacist before you take a medicine.
                </dd>
              </div>
              <div>
                <dt>We do not keep your full photo</dt>
                <dd>
                  Google&apos;s Gemini reads it and may use it to improve Google&apos;s products, so
                  photograph only the strip. If you sign in, we keep a tiny copy to help you find the
                  strip again, and you can delete it.
                </dd>
              </div>
              <div>
                <dt>Your box is yours alone</dt>
                <dd>
                  Only your account can open it, and one button deletes everything.{" "}
                  <Link href="/privacy">Read what we keep</Link>
                </dd>
              </div>
            </dl>
          </div>
        </section>

        <section className="end">
          <Pill depth={-0.12} angle={-32} fill={halves("var(--sun)", "#fff")} style={{ left: "5%", top: "20%", width: 130, height: 58 }} />
          <Pill depth={0.14} angle={0} fill="#fff" style={{ right: "6%", top: "42%", width: 92, height: 92 }} />
          <div className="wrap">
            <h2>Open the drawer and find out</h2>
            <a className="btn" href="#try">
              Try a scan
            </a>
            <footer>This is not medical advice.</footer>
          </div>
        </section>
      </main>
    </AccountProvider>
  );
}
