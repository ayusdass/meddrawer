import type { Metadata } from "next";
import { Shell } from "@/components/Shell";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `${BRAND}: what we keep` };

export default function Privacy() {
  return (
    <Shell>
      <div className="wrap words">
        <h1>What we keep</h1>
        <p>{BRAND} is a small personal project. It has no adverts, and it does not sell or share your data.</p>

        <h2>When you scan</h2>
        <ul>
          <li>
            Your photo goes to Google&apos;s Gemini to be read. Google may use it to improve its products,
            so photograph only the medicine, not a prescription or a label with a name on it. We send no
            name, email or account detail with it.
          </li>
          <li>We do not keep the full photo.</li>
        </ul>

        <h2>When you sign in</h2>
        <ul>
          <li>Google tells us your name, email address and profile picture link. We never see your password.</li>
          <li>
            We keep the medicines in your box, your past scans, their dates, and a tiny photo of each
            medicine so you can find it again. This can say something about your health.
          </li>
          <li>Only your account can open them. We keep at most 100 medicines and your 50 newest scans.</li>
        </ul>

        <h2>Cookies</h2>
        <p>We use only the cookies the app needs. None of them follow you around or show adverts.</p>
        <ul>
          <li>One holds a random number that counts your scans for the day. It does not say who you are.</li>
          <li>If you sign in, others keep you signed in. Signing out removes them.</li>
        </ul>

        <h2>Where it is</h2>
        <p>
          The database is with Supabase, in Tokyo. The site runs on Vercel. Both work for us and need the
          data to run the app. The person who runs {BRAND} could technically see it, but has no reason to.
        </p>

        <h2>How to delete it</h2>
        <p>
          Open your account and delete one scan, remove one medicine, or press &ldquo;Delete all my
          data&rdquo;. That removes your box, scans, photos and account from our database at once. Supabase
          may hold older copies in its backups for a short time.
        </p>
      </div>
    </Shell>
  );
}
