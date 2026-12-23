# Medicine box, sign-in and past scans

Plan 2 of 4. Spec: MedDrawer app design (Login, History, My Box). Look: `design/index.html`.
Agreed with the owner on 2026-12-23.

## Why

A home has a box full of strips. The app should answer "what do I already have for this?" and then help
find that strip in the box. **The photo is for finding it:** its shape, size and colour.

## What it does

- **Sign in with Google.** Scanning works without it. Signed in: 20 scans a day instead of 5.
- **Save to my box** on a result, with the expiry month. The app asks for the month when the strip did not show it.
- **My Box:** each medicine with its photo, what it is listed for, and its expiry. Search by name, ingredient or use.
  "Expires soon" from 3 months before. Expired items are apart, under "Expired. Do not use".
  A warning when two medicines share an ingredient. A photo can be added, replaced and enlarged.
- **Past scans:** photo, name and date, with a delete button for each.
- **Delete all my data** removes the box, the scans, the photos and the account itself.

## Rules

- Never say "take this", and never pick or rank a medicine for a symptom. Search says "in your box, listed for fever".
- Photos show the whole strip, uncropped and in colour, at most 400 px and about 20 KB. The full photo is never kept.
- The app never sees a password. Sign-in tokens are HTTP-only cookies, so page scripts cannot read them.
- Every change must come from our own pages.
- With no sign-in settings, the button is hidden and the rest of the app works as before.

## Choices

| Choice | Why |
|---|---|
| Google sign-in through Supabase | No password to hold. Its free plan sends too few emails for sign-in codes |
| Not "on the phone only" | People would lose the box with the phone |
| Photos in the database, not in file storage | Deleting a row or an account always deletes the photo with it |
| Row level security by user, in a transaction | A forgotten `where` in our code still cannot show another person's rows |
| A database function deletes the account | No all-powerful Supabase key on the server |
| 100 box items and 50 past scans each | Keeps the free database from filling up |

## Not now

Alerts outside the app, Hindi and Bengali, family sharing, cut-strip matching.
