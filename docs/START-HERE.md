# Start here: getting Nettrack fully working

Your site is live at **https://nettrack-uk.netlify.app**. These steps connect it to the services it needs.
Do them in order. Total time: about 45 minutes. You can do all of it on a laptop; most of it works on a phone too.

**Check your progress any time:** open **https://nettrack-uk.netlify.app/setup**. Every setting shows ✅ or ❌,
with where to find it. When everything in section 1 is ✅ and the database is connected, it says "Nettrack is set up".

Already done for you: `APP_URL`, `APP_SECRET`, `CRON_SECRET`, `TEST_MODE=true`, `COMPANY_NAME`,
`MAX_EMAILS_PER_COUPLE_PER_DAY`, `MAX_TEXTS_PER_COUPLE_PER_DAY`.

---

## How to add a setting on Netlify (you'll do this several times)
1. Go to **app.netlify.com** → open **nettrack-uk**.
2. **Site configuration → Environment variables → Add a variable → Add a single variable.**
3. **Key** = the name (e.g. `ADMIN_EMAIL`), **Value** = what you copied. Tick **Contains secret values** for keys and passwords.
4. **Create variable.**

After adding settings, go to **Deploys → Trigger deploy → Deploy project** so the site picks them up (takes about 2 minutes).

---

## Step 1. Supabase: the database (15 minutes, free)
1. **supabase.com** → **Start your project** → sign up.
2. **New project.** Name: `nettrack`. **Region: London (eu-west-2).** Make a strong database password and save it in your password manager. Free plan is fine to start.
3. Wait about 2 minutes while it's created.
4. Left menu → **SQL Editor** → **New query**. Open the file **`supabase/setup-all.sql`** from GitHub
   (open **github.com/ojr123-q/Nettrack/blob/claude/cool-fermi-cldzv8/supabase/setup-all.sql** and press the **Copy raw file** button, top right of the file), paste it all in, press **Run**.
   You should see "Success. No rows returned".
5. Left menu → **Authentication → URL Configuration**:
   - **Site URL:** `https://nettrack-uk.netlify.app`
   - **Redirect URLs → Add URL:** `https://nettrack-uk.netlify.app/auth/confirm`
6. **Authentication → Email Templates.** In **Magic Link** and in **Confirm signup**, replace the link in the message with:
   `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email` and press **Save**.
   Nicer: paste the ready-made branded emails from **`docs/supabase-email-templates.md`** instead. They already include that link.
7. **Project Settings → API** (or **API Keys**). Add these to Netlify:
   | Netlify key | Copy from Supabase |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL (starts `https://` and ends `.supabase.co`) |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon / publishable key |
   | `SUPABASE_SERVICE_ROLE_KEY` | service_role / secret key ⚠ never share this one |
8. Also add to Netlify: `ADMIN_EMAIL` = your email, `TEST_EMAIL` = your email, `PRIVACY_CONTACT_EMAIL` = your email, `AI_MOCK` = `true` (free practice replies until Step 2).
9. **Trigger deploy**, then open `/setup`. Section 1 should be all ✅.
10. Open `/login`, enter your email, click the link in the email. You're in as admin.

> The login email comes from Supabase. It only sends a few an hour, and only to you, which is fine for now.
> Before suppliers log in you'll switch it to Resend (README section 2a, the ⚠ note).

## Step 2. Claude: the AI that writes replies (5 minutes)
1. **console.anthropic.com** → sign up → **Billing** → add $10 credit → set a **monthly spend limit** (e.g. $30).
2. **API Keys → Create Key** → copy it.
3. Netlify: add `ANTHROPIC_API_KEY`, and **delete** `AI_MOCK` (or set it to `false`). Trigger deploy.

## Step 3. Resend: sending email (5 minutes, free)
1. **resend.com** → sign up **with the same email as `TEST_EMAIL`** (until you have a domain, Resend can only deliver to that address).
2. **API Keys → Create API Key** → copy it into Netlify as `RESEND_API_KEY`. Trigger deploy.

## Step 4. Try it
1. Log in → **New client** → make a test supplier (use your own details).
2. Open their form (shown on their page) and send an enquiry as if you were a couple. Wait 3 seconds before pressing send.
3. Within a minute you get an approval email. Approve it, and the reply comes to your inbox (test mode sends everything to you).

**At this point Nettrack works.** Everything below is for real clients.

---

## Before your first real client
- **Your own domain** (about £10/year, e.g. from Namecheap or 123-reg): add it to Resend so emails come from you, not a test address. README section 2c step 5.
- **Couples' replies:** turn on Resend receiving and the webhook (README section 2c steps 3–4), then add `EMAIL_INBOUND_DOMAIN` and `RESEND_WEBHOOK_SECRET`.
- **Supabase Pro** (about £20/month) so the database never pauses and gets daily backups. Free projects can be paused by Supabase.
- **Stripe** for payments (README section 2d).
- **ICO registration** (ico.org.uk, from £40/year).
- **A solicitor** to check: `docs/terms-of-service.md`, `docs/data-processing-note.md` and the privacy page.
- **Then** set `TEST_MODE` to `false` and trigger a deploy.

## Getting clients
- **`docs/sales-kit.md`:** who to approach first, messages to copy, answers to common questions, a demo script.
- **`docs/client-onboarding.md`:** what to send before a setup call, the call itself, and the welcome email.
- **`docs/brand/`:** your logo files, colours, Instagram profile picture, adding real photos to the website, and choosing a domain name (`domain-names.md`).

## Stuck?
Take a screenshot of the screen and send it to Claude.
