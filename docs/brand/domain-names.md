# Choosing your domain name

You need a domain before emails can go to real couples (Resend needs it to send from your own address).
I can't buy one or check availability for you. It needs your card and the search takes about 2 minutes.

## Shortlist (best first)
1. **nettrack.co.uk**: UK businesses trust `.co.uk` most, and it's what suppliers expect.
2. **nettrack.uk**: shorter; buy it with the `.co.uk` if both are free (about £20 a year for the pair).
3. **getnettrack.co.uk**: a common fallback if plain `nettrack` is taken.
4. **nettrackhq.co.uk** or **trynettrack.co.uk**: other fallbacks.
5. **nettrack.io**: only if every `.co.uk` option is gone (about £35 a year, less familiar to suppliers).

Avoid hyphens (`net-track.co.uk`) and numbers. They're hard to say on the phone.

## How to buy (5 minutes)
1. Search the name at **namecheap.com**, **123-reg.co.uk** or **porkbun.com** (all fine; Porkbun and Namecheap are usually cheapest to renew).
2. Buy **1 year** to start. Turn on **auto-renew** so it never lapses (if it lapses, your emails stop).
3. Say **no** to the extras (hosting, email, SSL, "privacy" upsells). Netlify and Resend cover everything.

## Then connect it (README sections 2c and 6)
- **Netlify:** open your project → **Domain management → Add a domain** → type it in and follow the steps. Netlify sets up the padlock (HTTPS) automatically.
- **Resend:** **Domains → Add domain** → `mail.yourdomain.co.uk` → copy the DNS records it shows into your domain company's DNS settings.
- Change `APP_URL` in Netlify to `https://yourdomain.co.uk`. Update the Supabase Site URL and redirect URL to match. Redeploy.

## ⚠ Check the name is safe to use
Before you spend money on branding, search the name **"Nettrack"** in the UK trade mark register: **gov.uk → "Search for a trade mark"**. Also search Companies House. If someone has registered it for software or marketing services, pick another name now, while changing is easy. Registering it yourself costs £170 online for one class, plus £50 for each extra class (classes 35 and 42 cover this kind of service). Ask a solicitor if unsure.
