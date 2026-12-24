# MedDrawer

<img src="public/icon-192.png" alt="" width="88" align="right">

MedDrawer tells you what a medicine is for. Photograph a strip, tube or bottle, check that the name is right, and read what it treats in plain words. Then save it to a medicine box, so you know what you have at home.

**Try it: [meddrawer.vercel.app](https://meddrawer.vercel.app)**

> MedDrawer is a personal project, not medical advice. No pharmacist has checked its facts. Always ask a doctor or pharmacist before you take a medicine.

## Demo

[Watch the version 1 walkthrough](docs/meddrawer-v1-demo.mp4) (59 seconds, with captions). It scans a strip, saves it to the box, searches the box for fever, and shows the layout on a phone. See the [changelog](CHANGELOG.md) for everything in version 1.0.

![Scanning a medicine strip, choosing the right name, and reading what it is for](docs/images/meddrawer-v1-scan.gif)

<p>
  <img src="docs/images/meddrawer-v1-result.png" alt="Result for Dolo 650 Tablet, starting with what it is for" width="72%">
  <img src="docs/images/meddrawer-v1-phone.png" alt="The same result on a phone" width="21%">
</p>

![Medicine box with a photo, use and expiry date for each medicine](docs/images/meddrawer-v1-box.png)

The strips in these pictures are drawings, and the medicine box is made up. The facts are the ones the app shows.

## Features

- **Scan or type.** Photograph the pack, or type the name. Phones can open the camera or the gallery.
- **You check the name first.** MedDrawer shows up to three close matches from 253,973 Indian medicines. It explains nothing until you choose yours.
- **The answer first.** What the medicine treats is at the top. Side effects, warnings and a link to the official source come after it.
- **Many kinds of medicine.** Tablets, syrups, creams, eye drops, nose sprays and inhalers. The app has facts for every ingredient in 86% of the medicines on its list. For the rest, it says to ask a pharmacist.
- **Medicine box.** Sign in with Google to save medicines with a small photo. Those near their expiry date are marked, and expired ones move to their own drawer.
- **Search by use.** Type fever, allergy or acidity to see which of your own medicines are listed for it.
- **Shared ingredients.** The box warns you when two of your medicines contain the same ingredient.
- **Past scans.** Signed-in visitors can look back at what they scanned.

## Safety rules

A wrong answer about a medicine can hurt someone, so the app follows a few fixed rules:

1. **It never says how many to take, or at what time of day.**
2. **It never picks a medicine for a symptom.** The box shows what each medicine is listed for, and does not rank them.
3. **It never explains a medicine before you confirm the name.** If none of the matches is yours, it says "Not sure. Please ask a pharmacist."
4. **AI only reads the pack.** Gemini copies the printed text. Every medical fact comes from [`data/salts.json`](data/salts.json), where each entry links to an official label or leaflet.
5. **It says what has not been checked.** Every result says that no pharmacist has reviewed it. Until one has, food advice always reads "ask your pharmacist".

## How a scan works

```mermaid
flowchart LR
    P["Phone or laptop"] -->|"Photo, shrunk in the browser"| S["Next.js on Vercel"]
    S -->|"Photo, with hidden data removed"| G["Gemini"]
    G -->|"Printed name, ingredients and expiry"| S
    S <-->|"Closest names, scan limits and the medicine box"| D[("PostgreSQL on Supabase")]
    F["data/salts.json"] -->|"Facts for each ingredient"| S
    S -->|"Matches first, then the facts for the one you choose"| P
```

1. The browser shrinks the photo. The server redraws it as a new image, which removes hidden data such as location.
2. Gemini returns the printed brand, ingredients and expiry date in a fixed format. Text in the photo is treated as data, never as an instruction.
3. PostgreSQL finds the closest brand names, even when a letter was misread. Medicines whose ingredients or strengths disagree with the pack are dropped.
4. You choose the right one. The server then looks up the facts written for that ingredient and that kind of medicine, so a cream never shows the facts for a tablet.

It is built with Next.js, React and TypeScript, with PostgreSQL and Google sign-in from Supabase.

## Privacy and security

- The full photo is not kept. Signed-in visitors keep a small copy, so they can find the pack again.
- Gemini gets no name, email or account detail. Google may use the photos to improve its products, so photograph only the medicine.
- The database checks who is asking on every row of the box and past scans, so one person cannot reach another's.
- The app's own database login can read the medicine list, but cannot change it.
- Guests get 5 scans a day, and signed-in visitors get 20. The whole app also has a daily limit.
- A strict content security policy lets a page run only its own scripts.
- **Delete all my data** in the account panel removes the box, scans, photos and account.

The [privacy page](https://meddrawer.vercel.app/privacy) says what is kept. To report a security problem, see [SECURITY.md](SECURITY.md).

## Run it yourself

You need Node.js 24, a [Supabase](https://supabase.com) project, and a Gemini API key from [Google AI Studio](https://aistudio.google.com).

1. Install the packages and copy the settings file.

   ```sh
   npm ci
   cp .env.example .env.local
   ```

2. In the Supabase SQL editor, run [`db/schema.sql`](db/schema.sql), then [`db/roles.sql`](db/roles.sql). Give the app's login a password with `alter role app_server password '...';`.

3. Fill in `.env.local`. The comments in it explain each setting. Make `COOKIE_SECRET` with `openssl rand -base64 32`.

4. Download `indian_medicine_data.csv` from the [Indian Medicine Dataset](https://github.com/junioralive/Indian-Medicine-Dataset). Put the database owner's address in `.env.owner` as `OWNER_DATABASE_URL`, then import the list.

   ```sh
   npx tsx --env-file=.env.owner scripts/import-brands.ts indian_medicine_data.csv
   ```

5. Start the app and open [localhost:3000](http://localhost:3000).

   ```sh
   npm run dev
   ```

The scanner works without accounts. To add sign-in and the medicine box, run [`db/accounts.sql`](db/accounts.sql), turn on Google in Supabase's sign-in settings, allow `http://localhost:3000/auth/callback` as a return address, and fill in the two `SUPABASE_` settings.

Never commit `.env.local` or `.env.owner`. Git ignores both.

## Run the checks

```sh
npm run lint
npm test
npx playwright install chromium
npm run test:e2e
```

The unit tests run against a small PostgreSQL inside Node, so they need no database. The browser tests use stand-in answers, so they use no scans. GitHub runs all of them on every push, along with a dependency audit, CodeQL, and a search for leaked keys.

## Known limits

- **Not reviewed.** The facts were matched to words in official sources, but no pharmacist has checked them.
- **Missing ingredients.** About 14% of the medicines have at least one ingredient without facts, because no official leaflet was found for it.
- **Sources from other countries.** Most facts come from US labels, and some from European and African ones. The advice in India may differ.
- **The medicine list.** It records at most two ingredients for each medicine. When there may be more, the app says so.
- **Photos.** Shiny foil, torn strips and faded print can stop the name from being read. You can type it instead.

## Credits

The medicine list is the [Indian Medicine Dataset](https://github.com/junioralive/Indian-Medicine-Dataset), used under the MIT License. See [THIRD_PARTY.md](THIRD_PARTY.md).

Made by [ayusdass](https://github.com/ayusdass).
