# Security

## Report a problem

Open this repository's **Security** tab on GitHub and choose **Report a vulnerability**. Only the maintainers can see the report. Please do not open a public issue.

## Replace a leaked key

Do this as soon as a key may have leaked. Deleting it from the code is not enough, because git keeps old versions.

In every case, put the new value in Vercel (Settings, Environment Variables) and in your own `.env.local`, then redeploy. The old value keeps running until you redeploy.

**Gemini key (`GEMINI_API_KEY`)**

1. In Google AI Studio, create a new key.
2. Replace it in Vercel and redeploy. Check that a scan works.
3. Delete the old key in Google AI Studio, and look at its usage for scans you did not make.

**The app's database password (`DATABASE_URL`)**

1. In the Supabase SQL editor, run `alter role app_server password '<new password>';`. The old password stops working at once.
2. Replace it in Vercel and redeploy.

This login can read the medicine list and count scans. It cannot change or delete medicines.

**The database owner's password (`OWNER_DATABASE_URL`)**

1. In Supabase, reset the database password in the project's database settings.
2. Update your own `.env.owner`. The app does not use this password, so there is nothing to redeploy.
3. The owner can change everything, so import the medicine list again.

**Cookie key (`COOKIE_SECRET`)**

1. Make a new one with `openssl rand -base64 32`.
2. Replace it in Vercel and redeploy. Every guest gets a new cookie and a fresh set of daily scans. Nothing else is lost.
