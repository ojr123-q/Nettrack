# Data processing note (for supplier agreements)

> **This is a plain-English starting point, not legal advice.** Have a solicitor or a GDPR consultant review it before you use it with clients. Items marked **⚖ CHECK** especially need a professional's eye.

Add this as a schedule to your client agreement. It covers what UK GDPR Article 28 requires a contract between a controller and a processor to include.

---

## Schedule: Data Processing

**Parties.** The Supplier (the wedding business, "Controller") and [YOUR LEGAL NAME / COMPANY], trading as Nettrack ("Processor").

**1. Roles.** The Supplier decides why couples' data is used (to answer and follow up enquiries and to ask past customers for reviews) and is the **data controller**. Nettrack processes that data only on the Supplier's behalf and is the **data processor**.

**2. What data and whose.** Couples who enquire with the Supplier, and the Supplier's past customers: names, email addresses, phone numbers, wedding date, venue, guest numbers, budget, the content of their messages, and the emails exchanged.

**3. What Nettrack does with it (the "instructions").** Receive enquiries; draft and send replies and follow-ups in the Supplier's name (with the Supplier's approval where they've chosen Approve-first); pass couples' replies on to the Supplier; send review requests after weddings; produce reports for the Supplier. Nettrack will not use the data for anything else, will not sell it, and will not contact couples on its own behalf.

**4. Confidentiality.** Anyone at Nettrack with access to the data is bound by confidentiality.

**5. Security.** Data is stored in a database hosted in the UK (London). Each supplier's data is separated by database-level access rules, and access requires a login. Card details are never stored (Stripe handles payments). Secrets are stored outside the code. **⚖ CHECK:** whether you need to list further measures (e.g. two-factor authentication on your admin accounts, which you should switch on in Supabase, Netlify, Resend, Anthropic and GitHub).

**6. Sub-processors.** The Supplier agrees to Nettrack using these providers:

| Provider | Purpose | Where |
|---|---|---|
| Supabase | Database and logins | UK (London region) |
| Netlify | Website hosting | USA / global |
| Resend | Sending and receiving email | USA |
| Anthropic | AI drafting of replies | USA |
| Stripe (Phase 3) | Subscription billing (Supplier's own details only) | UK/EU/USA |
| Twilio (Phase 4) | Text messages | USA |

Nettrack will tell the Supplier before adding or replacing a sub-processor, so the Supplier can object. **⚖ CHECK:** transfers to the USA need a lawful mechanism (the UK–US "data bridge" for certified companies, or the UK International Data Transfer Addendum). Check each provider's data processing agreement (most offer one online) and keep copies.

**7. Couples' rights.** Nettrack will help the Supplier respond to requests from couples (access, correction, deletion, objection). The admin dashboard can delete a couple's data on request, and unsubscribes are honoured permanently.

**8. Breaches.** Nettrack will tell the Supplier without undue delay (aim: within 24 hours) after becoming aware of a personal data breach affecting their data, with the information the Supplier needs to decide whether to report it to the ICO within 72 hours.

**9. Marketing rules (PECR).** Nettrack only emails couples who contacted the Supplier first, or who were the Supplier's customers (for review requests). Every follow-up and review email includes an unsubscribe link. The Supplier confirms that enquiries they forward or ask Nettrack to add came from couples who contacted them, and that any "past customers" they ask Nettrack to add for review requests really did book them. Review requests go only to couples marked as booked, at most twice (one request and one reminder), within a year of the wedding. Nettrack records whether the review link was clicked, but not whether a review was actually left.

**10. End of the agreement.** When the agreement ends, Nettrack will, at the Supplier's choice, return the data (as a spreadsheet export) or delete it within 30 days, unless the law requires keeping it.

**11. Audits.** Nettrack will provide the information reasonably needed to show it complies with this schedule. Nettrack keeps an activity log of what was sent, to whom and when.

---

## Things to get checked by a professional

1. **This whole schedule**, plus your main terms (liability cap, cancellation, what happens if an AI reply is wrong).
2. **AI-written emails sent in the Supplier's name:** who is responsible for their content. Approve-first mode helps. Consider a clause that the Supplier is responsible for keeping their profile (prices, availability rules) accurate.
3. **International transfers** to US providers (point 6).
4. **ICO registration and data protection fee** for you as a business.
5. **Retention period:** how long to keep enquiries that didn't book (suggest 12–24 months, then delete).
6. **Privacy notice wording** on `/privacy`.
7. **Insurance:** professional indemnity / cyber cover.
8. **Review requests:** whether emailing past customers for reviews fits the "soft opt-in" (similar products and services, with a chance to opt out at the time their details were collected). Ask the Supplier to mention review requests in their booking terms. Also check you're not asking only happy couples in a way that breaks the Digital Markets, Competition and Consumers Act 2024 rules on fake or selective reviews: Nettrack asks every booked couple, which is the safe approach.
9. **Your own terms of service and pricing page:** cancellation (the Customer Portal cancels at the end of the paid period), refunds, what happens to a client's data after they cancel (point 10), and that "coming soon" Pro features aren't promised by a date. If you become VAT-registered, prices need to show VAT correctly (Stripe Tax can help).
