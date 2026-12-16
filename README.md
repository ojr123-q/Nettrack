# Nettrack

A done-for-you enquiry service for UK wedding suppliers. Every enquiry gets an instant, personal reply in the supplier's own voice, follow-ups go out automatically until the couple replies, and you manage every client from one admin dashboard.

> **New here? Read [`docs/START-HERE.md`](docs/START-HERE.md)** — the step-by-step guide to getting the live site working. Check progress at `/setup` on your site.

> **Status: Phase 4 done** (core MVP, review requests, monthly reports, Stripe billing, public landing page, plus for Pro clients: text replies and follow-ups, missed-call text-back, and monthly social content ideas).

---

## Contents

1. [How it works (plain English)](#1-how-it-works-plain-english)
2. [Accounts you need to create](#2-accounts-you-need-to-create)
3. [Run it on your laptop](#3-run-it-on-your-laptop)
4. [Try it out](#4-try-it-out)
5. [Run the tests](#5-run-the-tests)
6. [Put it live on Netlify](#6-put-it-live-on-netlify)
7. [Adding a new client (under 15 minutes)](#7-adding-a-new-client-under-15-minutes)
8. [Going live with real couples: checklist](#8-going-live-with-real-couples-checklist)
9. [Running costs](#9-running-costs)
10. [Where things are in the code](#10-where-things-are-in-the-code)
11. [Troubleshooting](#11-troubleshooting)

---

## 1. How it works (plain English)

**Three kinds of people:**
- **You (admin):** you see every client, every enquiry, every AI draft and all the stats.
- **Suppliers (your clients):** they log in and see only their own enquiries. They approve or edit replies and update their details.
- **Couples:** they never log in. They only receive emails.

**An enquiry's journey:**
1. A couple fills in the supplier's website form, or the supplier forwards an email (Hitched, Bridebook, Facebook, their inbox) to their personal forwarding address, or you type it in.
2. Within a minute or two, Claude writes a reply in the supplier's voice, copying the past replies you pasted in at onboarding.
3. A **safety checker** reads every draft. If it mentions a price that isn't in the supplier's profile, a discount, "your date is free", runs over 150 words, or has leftover template text, it is **never sent automatically**. It waits for a human.
4. **Approve-first mode:** the supplier gets an email with big **Approve / Edit / Don't send** buttons that work on a phone. **Auto-send mode:** it goes straight out.
5. Follow-ups go out on **day 2, 5, 10 and 21** (changeable per client). The last one politely "closes the file". They only go out **8am–8pm UK time**, and never more than **2 emails per couple per day**.
6. When the couple **replies**, follow-ups stop instantly and their reply is forwarded to the supplier's normal inbox. The supplier just hits Reply. Follow-ups also stop when the enquiry is marked **Call booked, Booked or Lost**, or the couple **unsubscribes** (permanently).

7. **After the wedding (Phase 2):** when an enquiry is marked **Booked** and has a wedding date, the couple gets a short, warm **"please leave us a review"** email 7 days after the wedding (changeable per client), with a button to the supplier's Google review page. If they haven't clicked it **7 days later, one reminder** goes, and then never again. Clicks are counted. This only happens if the supplier has a Google review link in their details.
8. **Monthly report (Phase 2):** from **9am on the 1st** of each month, every client is emailed last month's figures: enquiries, average reply time **before vs after Nettrack**, follow-ups sent, couples who replied, bookings, booked £ value, review requests and review clicks. Anyone can view any month on the **Reports** page.

**How we know the couple replied:** every email to a couple has a hidden reply-to address unique to that enquiry (`reply+<code>@<your receiving domain>`). Replies come to us first, which stops the follow-ups, and then we pass them on to the supplier.

**Payments (Phase 3):** each client pays by card through Stripe, monthly or yearly (2 months free). When they cancel or stop paying, their automations **pause automatically** and you get an email. When they pay again, automations switch back on (but never a pause *you* made). A failed payment emails you a warning while Stripe retries. Clients change card, plan or cancel themselves through Stripe's billing page.

**Security:** the database itself enforces that a supplier can only ever see their own rows (Supabase "Row Level Security"). This is proven by automated tests (see section 5).

---

## 2. Accounts you need to create

You'll do these by hand. Each is free to start.

### a) Supabase: database and logins
1. Go to **supabase.com** → sign up → **New project**.
2. **Region: London (eu-west-2)**. This keeps data in the UK for UK GDPR. Choose a strong database password and save it in a password manager.
3. When it's ready, open **SQL Editor** → **New query**. **New project:** paste in the whole of **`supabase/setup-all.sql`** and press **Run**, once. That's everything. (It's the files below joined together.)

   **Updating an existing project:** paste in just the new file(s) from `supabase/migrations/`, in order:
   1. `20261216000001_init.sql` (Phase 1: the main tables and security rules)
   2. `20261216000002_reviews_reports.sql` (Phase 2: review requests and monthly reports)
   3. `20261216000003_billing.sql` (Phase 3: billing and demo requests)
   4. `20261216000004_health.sql` (the health check: spots the background job stopping)
   5. `20261216000005_sms_calls_ideas.sql` (Phase 4: texts, missed calls and content ideas)

   When a future update adds a new file here, run just that new file the same way.
4. **Authentication → URL Configuration:**
   - Site URL: `http://localhost:3000` for now (change it to your Netlify address later).
   - Redirect URLs: add `http://localhost:3000/auth/confirm` (and later `https://YOUR-SITE.netlify.app/auth/confirm`).
5. **Authentication → Email Templates.** In **both** "Magic Link" **and** "Confirm signup", replace the link with:
   ```
   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email
   ```
   This makes login links work even when opened on a different phone or browser (important for suppliers).
6. **Project Settings → API:** copy the **Project URL**, the **anon/publishable key** and the **service_role/secret key** into `.env.local` (see section 3).

> ⚠ **Login emails to suppliers:** Supabase's built-in email sender only delivers to members of your own Supabase team, and only a few emails an hour. That's fine for you logging in. Before suppliers log in, connect Resend as the sender: **Authentication → Emails → SMTP Settings** → host `smtp.resend.com`, port `465`, username `resend`, password = your Resend API key, sender = an address on your verified domain. This needs your own domain (see 2c).

### b) Anthropic: Claude, which writes the replies
1. Go to **console.anthropic.com** → sign up → **Billing**: add credit (start with $10).
2. **API Keys → Create key** → copy it into `ANTHROPIC_API_KEY`.
3. Set a monthly **spend limit** under Billing so a bug can never cost you much.

### c) Resend: sending and receiving email
1. Go to **resend.com** → sign up with **your own email** (in test mode, everything is delivered there).
2. **API Keys → Create** → copy it into `RESEND_API_KEY`.
3. **Receiving:** in Resend, open the receiving/inbound section and turn it on. Resend gives you a receiving domain like `abcd1234.resend.app`. Put that in `EMAIL_INBOUND_DOMAIN`. Each client's forwarding address will be `their-slug@abcd1234.resend.app`.
4. **Webhook:** Resend → **Webhooks → Add endpoint**:
   - URL: `https://YOUR-SITE.netlify.app/api/inbound` (it must be a public address, so do this after section 6)
   - Event: `email.received`
   - Copy the **signing secret** (starts `whsec_`) into `RESEND_WEBHOOK_SECRET`.
5. **Your own domain (before real clients).** Buy one (about £10 a year, e.g. `nettrack.co.uk`). In Resend → **Domains**, add `mail.yourdomain.co.uk` for sending and follow the DNS instructions. Then set `EMAIL_SEND_DOMAIN=mail.yourdomain.co.uk`. For receiving you can also add `in.yourdomain.co.uk` and switch `EMAIL_INBOUND_DOMAIN` to it. Until then, Resend's shared test sender can **only deliver to your own Resend login email**, which is exactly what test mode needs.

### d) Stripe: payments (Phase 3)
Card details only ever go to Stripe; Nettrack never sees or stores them.
1. Go to **stripe.com** → sign up. You'll start in **test mode** (the "Test mode" switch, top right), where nothing is charged. Test card: `4242 4242 4242 4242`, any future date, any CVC.
2. **Developers → API keys:** copy the **Secret key** (`sk_test_…`) into `STRIPE_SECRET_KEY`.
3. In a terminal, in the project folder: `npm run stripe:setup`. This creates the two products (Starter, Pro) and four prices (£150/month, £1,500/year, £250/month, £2,500/year). It's safe to run again.
4. **Settings → Billing → Customer portal:** press **Activate**, and turn on: *update payment method*, *view invoices*, *cancel subscriptions* (choose "at the end of the billing period"), and *switch plans*, adding all four Nettrack prices. Save.
5. **Webhook:** **Developers → Webhooks → Add destination** (needs a public address, so do this after section 6):
   - URL: `https://YOUR-SITE.netlify.app/api/stripe/webhook`
   - Events: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused`, `customer.subscription.resumed`, `invoice.payment_failed`
   - Copy the **signing secret** (`whsec_…`) into `STRIPE_WEBHOOK_SECRET`.
   - *Testing on your laptop instead:* install the Stripe CLI, run `stripe listen --forward-to localhost:3000/api/stripe/webhook`, and use the `whsec_…` it prints.
6. **Settings → Business → Customer emails:** turn on emails for successful payments and failed payments, so Stripe sends clients their receipts and "please update your card" emails.
7. **Going live:** finish Stripe's account activation (business details, bank account), switch off test mode, then repeat steps 2–5 with the **live** key (`sk_live_…`) and a new live webhook. Put the live keys in Netlify.

### e) Twilio: texts and missed calls (Phase 4, Pro clients only)
You only need this once a client is on the **Pro** plan. Without it, texts are just printed in the log (nothing is sent or charged).
1. Go to **twilio.com** → sign up → upgrade from the trial (add about £20 credit). Trial accounts can only text numbers you've verified.
2. **Console → Account Info:** copy the **Account SID** (`AC…`) into `TWILIO_ACCOUNT_SID` and the **Auth Token** into `TWILIO_AUTH_TOKEN`. The Auth Token is also how the app checks that calls and texts really came from Twilio.
3. **Buy one UK mobile number per Pro client** (**Phone Numbers → Buy a number** → country United Kingdom, type *Mobile*, ticked *SMS* and *Voice*). It costs about £1 a month.
   ⚠ **Flag:** Twilio makes you submit a **UK regulatory bundle** (your business name and a UK address, sometimes ID) before you can buy a UK number. Approval can take a few days, so start early. Ask Twilio support if it's rejected.
4. Open the number in Twilio and set (both **HTTP POST**). The client's page in Nettrack shows these exact addresses:
   - **Messaging → A message comes in:** `https://YOUR-SITE.netlify.app/api/twilio/sms`
   - **Voice → A call comes in:** `https://YOUR-SITE.netlify.app/api/twilio/voice`
5. In Nettrack, open the client → **Edit** → section 8: set their plan to **Pro**, tick **Texts on**, enter the Twilio number, and choose one of the two missed-call setups:
   - **Setup A, a new number for couples:** fill in **Forward calls to** with the supplier's own mobile. Couples ring the Twilio number; it rings the supplier for 20 seconds; if they don't pick up, the couple gets the text. The supplier puts the new number on their website and Instagram.
   - **Setup B, keep their own number:** leave **Forward calls to** empty. The supplier sets their mobile to divert unanswered calls to the Twilio number (most UK networks: dial `**61*` + the Twilio number + `#` and press call; to undo, dial `##61#`). ⚠ Some networks charge for diverted calls; the supplier should check their tariff.
6. While `TEST_MODE=true`, every text goes to `TEST_PHONE` (your own mobile) instead of the couple.

**What texts do:** when the first reply email goes out, the couple also gets a short text (if they gave a mobile). One follow-up text goes with the first follow-up email. Texts are only sent 8am–8pm, at most `MAX_TEXTS_PER_COUPLE_PER_DAY` automatic texts a day, and every text says "Reply STOP to opt out" where needed. If a couple replies STOP, they're never texted again by that supplier. If they text back anything else, follow-ups stop and the supplier gets an email with their message.

> ⚠ **Flag for a professional:** texting couples is covered by PECR in the same way as email. Nettrack only texts couples who contacted the supplier first (the "soft opt-in"), and honours STOP permanently, but get the wording of your client contract and privacy page checked. Twilio is a US company, so phone numbers and texts pass through the US (covered by Twilio's data-processing agreement and the UK–US data bridge; check Twilio is still certified).

### f) Netlify: hosting (section 6)
Sign up at **netlify.com** with your GitHub account.

### g) GitHub: your code
The code lives in your `Nettrack` repository. Make sure the Claude GitHub App has access to it (https://claude.ai/connect-github) so updates can be pushed.

---

## 3. Run it on your laptop

You need **Node.js 22.12 or newer** (download from nodejs.org).

```bash
git clone https://github.com/ojr123-q/Nettrack.git
cd Nettrack
npm install
cp .env.example .env.local      # then open .env.local and fill it in
```

Make the two secrets (run this twice, once for `APP_SECRET` and once for `CRON_SECRET`):
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Load the test data (2 fake suppliers, 10 enquiries):
```bash
npm run seed
```

Start the app, and in a **second terminal** start the scheduler, which sends due emails every 30 seconds:
```bash
npm run dev        # terminal 1 → open http://localhost:3000
npm run worker     # terminal 2
```

**Cheapest way to test:** set `AI_MOCK=true` (template replies, no Claude cost) and leave `RESEND_API_KEY` empty. Emails are then printed in terminal 1 instead of being sent. Switch both on when you want to see real AI replies land in your inbox.

---

## 4. Try it out

1. Go to http://localhost:3000/login and enter your `ADMIN_EMAIL`. Click the link in the email.
2. **Dashboard:** this month's numbers, things waiting for approval, and a card per client.
3. **Pipeline:** the board (swipe sideways on a phone) or the list. Open an enquiry.
4. **Approve a reply:** "Sophie & Tom" (Dave's Discos) has a reply waiting. Edit it if you like, then tap **Approve & send**.
5. **Website form:** open http://localhost:3000/f/demo-daves-discos, fill it in as a couple, and wait **at least 3 seconds** before sending (the spam filter ignores anything faster). Within a minute a draft appears on the enquiry, and you get an approval email (Dave is in Approve-first mode). Lens & Lace is in **Auto-send** mode, so try `/f/demo-lens-and-lace` too.
6. **Change a status** to *Booked* and watch the scheduled follow-ups switch to "Cancelled".
7. **Logs** (admin): failed sends with a Retry button, plus the "Run due work now" button.
8. **Review requests (Phase 2):** the demo data has past customers whose weddings have happened: *Megan & Josh* (Dave) and *Ella & Sam* (Lens & Lace). With `npm run worker` running, between 8am and 8pm, their review requests are created and sent (to your `TEST_EMAIL`). Open the couple's page to see the **Review request** box. Click **Leave a review** in the email and the box changes to "They clicked". *Rachel & Owen* shows one that has already been clicked. To try it outside 8am–8pm, temporarily change the hours in `src/lib/schedule.ts`.
9. **Add a past customer:** **Add enquiry** → choose *"A past customer, already booked"*, give the wedding date, and they'll be asked for a review at the right time. No AI reply or follow-ups are sent to them.
10. **Reports:** open **Reports**, pick a client and month, and tap **Send this report now** to email it to yourself (test mode).
11. **Landing page (Phase 3):** open http://localhost:3000 and fill in **Book a free demo** (wait 3 seconds before sending). It appears at the top of your dashboard and you get an email.
12. **Payments (Phase 3, Stripe test mode):** open a client's page → **Billing** → choose a plan → pay with card `4242 4242 4242 4242`. With `stripe listen` running (section 2d step 5), the status changes to *Active*. To see what happens when someone cancels: in Stripe → **Customers** → that customer → their subscription → **Cancel subscription → Immediately**. The client's automations pause and you get an email. (Clients cancelling through **Manage billing** stop at the end of the period they've paid for.)
13. **Texts and missed calls (Phase 4):** Dave's Discos is on **Pro** with texts on. Open *Priya & Sam*: the **Texts** box shows the reply text that went with the email, and you can send a one-off text. *Caller 07700 900303* shows a missed call that was texted back, and the couple's text reply. With no Twilio keys, texts you send are printed in terminal 1.
14. **Content ideas (Phase 4):** open **Ideas**, choose Dave's Discos and press **Write this month's ideas**. With `AI_MOCK=true` you get sample ideas straight away; with real Claude it takes a few minutes (it uses Anthropic's cheaper batch service, so refresh the page). Each idea has a hook, a shot list and a caption with a **Copy** button. Every Pro client automatically gets 5 new ideas by email on the 1st of each month.
15. **Supplier view:** the demo suppliers log in as `you+dave@…` and `you+priya@…` (plus-versions of your email). See the note in 2a about login emails.

> Forwarded enquiries and couples' replies arrive through the Resend webhook, which needs a public web address. Test those once the app is on Netlify (section 6).

---

## 5. Run the tests

```bash
npm test            # 138 logic tests: timings, safety checker, forms, links, reports, review emails, prices, billing rules, Stripe and Twilio signatures, phone numbers, STOP replies, content ideas, system health. No setup needed.
npm run test:db     # 98 database tests: proves suppliers can't see each other's data (including texts, calls and content ideas) or touch billing and phone settings, and checks who gets review requests
```

The security tests need a PostgreSQL database to create a throwaway copy in. The easiest way is **Docker Desktop** + `npx supabase start` (they connect to it automatically). Or point them at any Postgres:
```bash
TEST_DATABASE_URL=postgresql://postgres:password@localhost:5432/postgres npm run test:db
```

What the security tests prove, logged in as Supplier A, they **cannot**:
- see any of Supplier B's clients, enquiries, emails, unsubscribes, audit log or errors
- change, approve, move, or delete Supplier B's data
- attach a message to B's enquiry, give themselves access to B, or make themselves admin
- change their own admin-only settings (slug, pause switch)
- see or cancel Supplier B's review requests or reports, create review requests, or write reports
- change their own plan, subscription status or Stripe details, or see demo requests
- see Supplier B's texts, missed calls, text opt-outs or content ideas, write texts directly, remove an opt-out, or change their own text-number settings

Not-logged-in visitors see nothing at all.

The database tests also check **who is due a review request**: only booked couples, with a wedding date at least the client's delay ago (but within the last year), an email address, a supplier with a review link who isn't paused, who haven't been asked before and haven't unsubscribed.

---

## 6. Put it live on Netlify

1. Netlify → **Add new project → Import from GitHub** → choose `Nettrack`. Netlify detects Next.js automatically.
2. **Site configuration → Environment variables:** add every setting from your `.env.local`, but set `APP_URL` to your Netlify address (e.g. `https://nettrack.netlify.app`).
3. Deploy. Then:
   - **Supabase → Authentication → URL Configuration:** set Site URL to your Netlify address and add `https://YOUR-SITE.netlify.app/auth/confirm` to Redirect URLs.
   - **Resend → Webhooks:** add `https://YOUR-SITE.netlify.app/api/inbound` (section 2c step 4).
   - **Stripe → Webhooks:** add `https://YOUR-SITE.netlify.app/api/stripe/webhook` (section 2d step 5), then put its `whsec_…` secret in Netlify and redeploy.
   - **Twilio (Pro clients):** set each number's Messaging and Voice addresses (section 2e step 4). Twilio checks are tied to `APP_URL`, so it must exactly match your site's address (no trailing slash).
4. **Check the scheduler:** Netlify → **Logs → Functions → tick** should show a line every minute, like `[tick] 200 {"ok":true,"processed":0,...}`.
5. Send yourself a test enquiry through `https://YOUR-SITE.netlify.app/f/demo-daves-discos`.

> **Time limits:** Netlify functions have a time limit (around 10–26 seconds depending on plan). Each Claude reply takes a few seconds, and the scheduler stops starting new work after 18 seconds and picks up the rest next minute. If you see "Interrupted – retrying" on the Logs page, the limit is too tight. Upgrading Netlify or lowering the AI's thinking effort in `src/lib/ai/claude.ts` fixes it.

---

## 7. Adding a new client (under 15 minutes)

**Before the call**, ask the supplier to send you:
- 3–5 real replies they've sent to couples (copy-paste from their email or Hitched)
- their packages and starting prices, deposit, and how booking works
- their common questions and answers, their calendar or booking link, their Google review link
- roughly how long they currently take to reply (for the before/after report)

**On the call:**
1. **Dashboard → New client.** Fill in the 7 short sections. Paste past replies with a line containing just `---` between each.
2. Choose **Approve first** to start with. Switch to Auto-send once they trust the replies.
3. Press **Create client**. You land on their page with **setup details** to send them:
   - **Website form:** one line of code to paste into their website (Wix: *Add → Embed code*; Squarespace: *Code block*; WordPress: *Custom HTML block*), or just link to the form page.
   - **Forwarding address:** in Gmail, *Settings → Forwarding → Add a forwarding address*. Gmail emails a confirmation code to that address; you'll find the code in the subject line on your **Logs** page. Then they create a filter, e.g. "from: hitched.co.uk OR bridebook.com", that forwards to it. Or they can forward enquiries one at a time.
   - **Login:** they go to `/login` with their email.
4. Send a test enquiry through their form together and approve it on their phone.
5. **Payment (Phase 3):** on their client page, the **Billing** box has a **payment link** (valid 14 days). Send it to them, or open it together on the call. They choose Starter or Pro, monthly or annual, and pay with Stripe. Their status changes to *Active* within a minute. If you look after someone for free, just don't send it: clients with no subscription keep working.
6. *(Optional, Phase 2)* Ask for a list of couples whose weddings were in the last few months and who haven't left a review yet. Add each through **Add enquiry → "A past customer"** with their wedding date, and they'll get a review request. Only add real past customers (PECR).

Forwarded emails from the supplier's own address or from known platforms (Hitched, Bridebook, Facebook and others) are trusted. Anything else is saved but always waits for approval.

---

## 8. Going live with real couples: checklist

- [ ] Own domain verified in Resend; `EMAIL_SEND_DOMAIN` set (SPF/DKIM records added)
- [ ] Supabase sending login emails through Resend SMTP (section 2a)
- [ ] Spend limit set on Anthropic
- [ ] Privacy page (`/privacy`) and the data-processing note (`docs/data-processing-note.md`) **checked by a solicitor**
- [ ] A signed agreement with each supplier that includes the data-processing terms
- [ ] Registered with the ICO (data protection fee, from £40 a year), which processors and controllers in the UK usually need. Check at ico.org.uk.
- [ ] Tried at least 10 real-looking enquiries in test mode, and the replies look right
- [ ] Stripe account activated, live keys and live webhook in Netlify, `npm run stripe:setup` run with the live key, Customer Portal activated in live mode
- [ ] Your prices and plan features checked in `src/lib/plans.ts`
- [ ] Pro clients only: Twilio account upgraded, UK regulatory bundle approved, a number bought per client, both webhook addresses set, and a test text and a test missed call tried with `TEST_PHONE` set to your mobile
- [ ] Terms of service for clients (cancellation, refunds, what each plan includes) **checked by a solicitor**
- [ ] **Logs → System health** shows only ✅ (apart from “Test mode”, and “Billing” if you're not taking card payments yet)
- [ ] **Then** set `TEST_MODE=false` on Netlify and redeploy, and check **System health** again

After going live, glance at your dashboard each day: if anything stops working (the background job stops, emails get stuck, a key setting is missing), a **red “Something needs fixing” box** appears at the top saying what and how to fix it.

---

## 9. Running costs

Assumptions: each client gets **30 enquiries a month**. Each enquiry uses about **4 AI drafts** (first reply plus follow-ups, many of which stop early) and about **6 emails** (replies, follow-ups, approval, forwarded reply). Prices checked December 2026, converted at $1 ≈ £0.79. Check the providers' pricing pages, as these change.

| | 10 clients | 50 clients | 100 clients |
|---|---|---|---|
| Supabase (Pro, needed so the free database doesn't pause) | £20 | £20 | £20–£30 |
| Netlify (free plan may be enough at first; Pro if limits are hit) | £0–£15 | £15 | £15 |
| Resend (free = 3,000 emails/month, 100/day; Pro = 50,000) | £16 | £16 | £16 |
| Claude (about £0.08 per enquiry) | ~£25 | ~£120 | ~£240 |
| Content ideas (Pro: about £0.05 per client a month, batch half-price) | £0–£1 | ~£1 | ~£3 |
| Twilio (Pro clients only: number ~£1/month + ~4p a text + ~1p a minute for forwarded calls; about £4 per client a month) | per Pro client | per Pro client | per Pro client |
| Domain | £1 | £1 | £1 |
| Review requests + monthly reports (Phase 2: no AI, just a few extra emails) | £0 | £0 | £0 |
| Stripe fees (about 1.5% + 20p per UK card payment, plus 0.7% for subscriptions; taken from payments, not billed) | ~£40 | ~£200 | ~£400 |
| **Total per month** | **~£60–£75** | **~£170** | **~£290–£300** |
| Your income at £150–£250/client | £1,500–£2,500 | £7,500–£12,500 | £15,000–£25,000 |

Claude is the biggest cost. Ways to reduce it later: prompt caching (the supplier profile is the same every time), or a smaller model (`AI_MODEL=claude-haiku-5-5`) for follow-ups. Test quality before switching.

---

## 10. Where things are in the code

| What | Where |
|---|---|
| Database tables + security rules | `supabase/migrations/` |
| The automatic engine (send, follow-up, stop) | `src/lib/engine.ts` |
| AI instructions (edit to change the writing style) | `src/lib/ai/prompts.ts` |
| Safety checker | `src/lib/ai/guardrails.ts` |
| Email designs | `src/lib/email/templates.ts` |
| Timing rules (quiet hours, follow-up days, review timing, months) | `src/lib/schedule.ts` |
| Review requests, reminders and click counting | `src/lib/reviews.ts`, `src/app/rv/` |
| Monthly reports | `src/lib/reports.ts` (sending), `src/lib/report-stats.ts` (the figures), `src/app/(app)/reports/` |
| **Prices and plan features** | `src/lib/plans.ts` |
| Stripe: checkout, portal, webhook | `src/lib/billing.ts`, `src/app/api/stripe/webhook/`, `src/app/pay/`, `src/app/(app)/billing/` |
| Landing page and demo form | `src/app/page.tsx`, `src/app/_landing/`, `src/lib/demo.ts` |
| Forwarded emails and couples' replies | `src/lib/inbound.ts`, `src/app/api/inbound/` |
| Texts and missed calls (Twilio) | `src/lib/sms/`, `src/app/api/twilio/`, `src/lib/phone.ts` |
| Content ideas | `src/lib/ai/content-ideas.ts` (the AI instructions), `src/lib/ideas.ts` (monthly run), `src/app/(app)/ideas/` |
| Pages | `src/app/` (logged-in pages are in `src/app/(app)/`) |
| Scheduler | `netlify/functions/tick.mts` (live), `scripts/worker.ts` (laptop) |
| Test data | `scripts/seed.ts` |
| Tests | `tests/` |
| All settings explained | `.env.example` |
| Setup checklist page (`/setup`) | `src/app/setup/`, `src/lib/setup-status.ts` |
| Client terms (draft), onboarding pack | `docs/terms-of-service.md`, `docs/client-onboarding.md` |

---

## 11. Troubleshooting

- **"Missing setting X"**: add it to `.env.local` (or Netlify environment variables) and restart.
- **Login link says expired:** links work once and expire after an hour. Check you changed the email templates (2a step 5).
- **Red “Something needs fixing” box on the dashboard:** open **Logs → System health**; each line says what's wrong and what to do.
- **Nothing is being sent:** is `npm run worker` running (laptop), or is the `tick` function showing every minute (Netlify)? Check the **Logs** page for errors.
- **Emails don't arrive (no domain yet):** Resend's test sender only delivers to the email you signed up to Resend with. Keep `TEST_MODE=true` and `TEST_EMAIL` set to that address.
- **A reply is stuck "Waiting for approval" in Auto-send mode:** the safety checker found a problem. The warning is shown on the enquiry.
- **No review request was sent:** the enquiry must be **Booked**, have a **wedding date** and an email address, and the supplier needs a **Google review link** in their details (and mustn't be paused). Requests go out between 8am and 8pm, the given number of days after the wedding. Weddings more than a year ago are skipped. The couple's page says what's happening.
- **Review clicks look too high or too low:** some work email systems "click" every link to scan it. We only count a click when the page's JavaScript runs, which filters most of those out, but it isn't perfect.
- **A monthly report didn't arrive:** check the **Reports** page for that month (it shows "sent" or the error) and the **Logs** page. Paused clients don't get reports. You can always press **Send this report now**.
- **Paid, but the status still says "No subscription":** the Stripe webhook isn't reaching the app. In Stripe → Webhooks, open your endpoint and look at recent deliveries for errors. Check `STRIPE_WEBHOOK_SECRET` matches that endpoint (test and live have different secrets). On your laptop, `stripe listen` must be running.
- **"No Stripe price called nettrack_…":** run `npm run stripe:setup` with the same key (test or live) the app is using.
- **A client's automations paused by themselves:** their subscription was cancelled or payments failed (you'll have had an email, and the Logs page says so). They switch back on automatically when the client pays again.
- **Forwarded enquiries don't appear:** check the Resend webhook is pointed at `/api/inbound` with event `email.received`, and that `RESEND_WEBHOOK_SECRET` matches.
- **Texts aren't sent:** the client must be **Pro**, have **Texts on** and a Twilio number, and not be paused; the couple must have given a UK mobile (07…), not replied STOP, and it must be 8am–8pm. In test mode, `TEST_PHONE` must be set or texts are only printed. **Logs → System health → Texts** says what's missing; failed texts are listed on the Logs page with a Retry button.
- **Twilio says "11200 HTTP retrieval failure" or the app logs "bad Twilio signature":** the webhook address in Twilio must start with exactly your `APP_URL` (same `https://`, no trailing slash), and `TWILIO_AUTH_TOKEN` must be the current one (it changes if you regenerate it in Twilio).
- **A couple rang but got no text:** withheld numbers and landlines can't be texted (the supplier still gets an email). A number is only texted back once every 24 hours. In Setup B, check the divert is on: dial `*#61#`.
- **Content ideas stuck on "Working on it":** they normally take a few minutes. After 25 hours they're marked failed and you can press the button again. Check the Anthropic key and credit.
