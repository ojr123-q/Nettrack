/**
 * PUBLIC LANDING PAGE (Phase 3): what Nettrack does, pricing, FAQs and
 * "Book a free demo". Edit the wording freely; prices come from src/lib/plans.ts.
 */
import { Logo } from "@/components/logo";
import Link from "next/link";
import { annualPence, PLANS } from "@/lib/plans";
import { formatPounds } from "@/lib/types";
import { buttonClass } from "@/components/ui";
import { DemoForm } from "./_landing/demo-form";
import { SupplierTypes } from "./_landing/supplier-types";

const STEPS = [
  {
    title: "A couple gets in touch",
    text: "Through your website, Hitched, Bridebook, Instagram or your inbox. Everything lands in one place.",
  },
  {
    title: "They get a reply in under 2 minutes",
    text: "Personal, warm and written in your voice, using your real packages and FAQs. Approve it from your phone with one tap, or let it send itself.",
  },
  {
    title: "Follow-ups until they book or say no",
    text: "Friendly nudges on day 2, 5, 10 and 21 that stop the moment they reply. You just pick up the conversation.",
  },
];

const FEATURES = [
  ["Never invents anything", "It never makes up prices, availability or discounts. If it isn't sure, it says you'll confirm personally."],
  ["Sounds like you", "It learns from replies you've already sent, so every reply sounds like you wrote it."],
  ["You stay in control", "Approve, edit or reject every reply from your phone until you're happy to let it run."],
  ["Reviews on autopilot", "A week after each wedding, your couples are asked for a Google review, with one gentle reminder."],
  ["Never miss a call (Pro)", "Missed a call while you're at a wedding? The couple gets a friendly text within a minute, and you get their number by email."],
  ["Texts as well as email (Pro)", "Couples who leave a mobile number get a short text with your reply, so it's seen straight away, not lost in their inbox."],
  ["Content ideas every month (Pro)", "Five short video ideas with captions on the 1st of each month, written for your business and the season."],
  ["Know your numbers", "See every enquiry, its value and where it's up to, plus a report on the 1st of every month."],
  ["UK GDPR friendly", "Data stored in the UK/EU, unsubscribe links on every follow-up, and a data processing agreement."],
];

const FAQS = [
  ["Will couples know it's automated?", "The replies are written in your style, from your name, using your real information. We recommend starting in approve-first mode, so nothing goes out until you've read it."],
  ["What if a couple asks something it doesn't know?", "It won't guess. It tells them you'll confirm personally, and flags it for you. It never invents prices, availability or discounts."],
  ["Do I need to change my website or email?", "No. You add one line to your website for the enquiry form (or we do it for you), and forward platform enquiries to your own Nettrack address. Replies from couples come straight to your normal inbox."],
  ["How long does setup take?", "About 15 minutes on a call. Send us a few of your past replies, your packages and FAQs, and we set everything up."],
  ["Is there a contract?", "No long contract. Pay monthly and cancel any time, or pay annually and get 2 months free."],
  ["What about GDPR and spam rules?", "We only email couples who contacted you first, or who booked you (for reviews). Every follow-up has an unsubscribe link that's respected permanently, and you can have a couple's data deleted on request. You're the data controller and we're your processor, with a data processing agreement."],
  ["Who is it for?", "UK wedding suppliers: DJs, photographers, videographers, florists, bands, photo booths, caterers and mobile bars."],
];

export default function Home() {
  return (
    <div className="bg-white">
      {/* ---------- Top bar ---------- */}
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4">
        <Logo size={32} className="text-xl" />
        <nav className="flex items-center gap-4 text-sm font-semibold">
          <a href="#pricing" className="hidden text-gray-700 sm:inline">Pricing</a>
          <a href="#faq" className="hidden text-gray-700 sm:inline">FAQ</a>
          <Link href="/login" className="text-gray-700">Log in</Link>
          <a href="#demo" className="rounded-xl bg-brand-600 px-4 py-2 text-white">Free demo</a>
        </nav>
      </header>

      {/* ---------- Hero ---------- */}
      <section className="mx-auto max-w-4xl px-4 pb-16 pt-10 text-center sm:pt-16">
        <p className="mb-3 text-sm font-semibold uppercase tracking-wide text-brand-600">For UK wedding suppliers</p>
        <h1 className="text-4xl font-bold leading-tight sm:text-5xl">Couples book whoever replies first. <span className="text-brand-700">Make it you.</span></h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-gray-600">
          Couples message several suppliers at once and often book the one who gets back first. Nettrack replies to every enquiry in under 2 minutes, in your voice, and follows up until they book, even while you&apos;re working a wedding.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <a href="#demo" className={buttonClass("primary")}>Book a free demo</a>
          <a href="#how" className={buttonClass("secondary")}>See how it works</a>
        </div>
        <p className="mt-4 text-sm text-gray-500">Done for you · set up on one call · cancel any time</p>
      </section>

      {/* ---------- Example: what a couple sees ---------- */}
      <section className="mx-auto max-w-4xl px-4 pb-16">
        <h2 className="text-center text-2xl font-bold sm:text-3xl">What your couples see</h2>
        <p className="mt-2 text-center text-gray-600">An example: an enquiry comes in late on a Saturday while you&apos;re at a wedding.</p>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-gray-200 bg-gray-50 p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">10:41pm · Enquiry from Sophie</p>
            <p className="mt-3">&ldquo;Hi! We&apos;re getting married at Hampton Manor next August, about 120 guests. Are you free and how much is it?&rdquo;</p>
          </div>
          <div className="rounded-2xl border-2 border-brand-600 bg-white p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">10:42pm · Your reply, sent by Nettrack</p>
            <p className="mt-3">&ldquo;Hi Sophie, congratulations! Hampton Manor is a lovely venue. Our Full Day package is from £895 and covers your ceremony, drinks and evening. I&apos;ll check the diary for your date and confirm personally. Would a quick call this week help? Dave&rdquo;</p>
          </div>
        </div>
        <p className="mt-3 text-center text-sm text-gray-500">Written from your real prices and past replies. No reply from them? A friendly follow-up goes out a couple of days later.</p>

        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl bg-brand-50 p-5">
            <h3 className="font-bold">You do this</h3>
            <ul className="mt-2 space-y-1 text-gray-700">
              <li>✓ One 15-minute setup call</li>
              <li>✓ Tap &ldquo;approve&rdquo; on your phone (or let it send itself)</li>
              <li>✓ Talk to couples who are ready to book</li>
            </ul>
          </div>
          <div className="rounded-2xl bg-brand-600 p-5 text-white">
            <h3 className="font-bold">We do the rest</h3>
            <ul className="mt-2 space-y-1">
              <li>✓ Reply to every enquiry in under 2 minutes</li>
              <li>✓ Follow up until they book or say no</li>
              <li>✓ Ask past couples for Google reviews</li>
              <li>✓ Send you a report every month</li>
            </ul>
          </div>
        </div>
      </section>

      {/* ---------- How it works ---------- */}
      <section id="how" className="bg-brand-50 py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-center text-3xl font-bold">How it works</h2>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <div key={s.title} className="rounded-2xl bg-white p-6 shadow-sm">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-brand-600 font-bold text-white">{i + 1}</div>
                <h3 className="text-lg font-bold">{s.title}</h3>
                <p className="mt-2 text-gray-600">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <SupplierTypes />

      {/* ---------- Features ---------- */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-center text-3xl font-bold">Built for how wedding suppliers actually work</h2>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(([title, text]) => (
            <div key={title} className="rounded-2xl border border-gray-200 p-6">
              <h3 className="font-bold">{title}</h3>
              <p className="mt-2 text-gray-600">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- Pricing ---------- */}
      <section id="pricing" className="bg-brand-50 py-16">
        <div className="mx-auto max-w-5xl px-4">
          <h2 className="text-center text-3xl font-bold">Simple pricing</h2>
          <p className="mt-2 text-center text-gray-600">One extra booking a year pays for it. Pay annually and get 2 months free.</p>
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {Object.values(PLANS).map((p) => (
              <div key={p.id} className={`flex flex-col rounded-2xl bg-white p-6 shadow-sm ${p.id === "pro" ? "ring-2 ring-brand-600" : ""}`}>
                <h3 className="text-xl font-bold">{p.name}</h3>
                <p className="text-gray-500">{p.tagline}</p>
                <div className="mt-4 text-4xl font-bold">{formatPounds(p.monthlyPence)}<span className="text-base font-normal text-gray-500"> / month</span></div>
                <div className="text-sm text-gray-500">or {formatPounds(annualPence(p.id))} a year</div>
                <ul className="mt-5 flex-1 space-y-2">
                  {p.features.map((f) => <li key={f} className="flex gap-2"><span className="text-brand-600">✓</span><span>{f}</span></li>)}
                </ul>
                <a href="#demo" className={buttonClass(p.id === "pro" ? "primary" : "secondary", "mt-6 w-full")}>Book a free demo</a>
              </div>
            ))}
          </div>
          <p className="mt-4 text-center text-sm text-gray-500">Payments handled securely by Stripe. Cancel any time.</p>
        </div>
      </section>

      {/* ---------- FAQ ---------- */}
      <section id="faq" className="mx-auto max-w-3xl px-4 py-16">
        <h2 className="text-center text-3xl font-bold">Questions</h2>
        <div className="mt-8 divide-y divide-gray-200 rounded-2xl border border-gray-200">
          {FAQS.map(([q, a]) => (
            <details key={q} className="group p-5">
              <summary className="cursor-pointer list-none font-semibold">
                <span className="flex items-center justify-between gap-3">{q}<span className="text-brand-600 transition group-open:rotate-45">+</span></span>
              </summary>
              <p className="mt-3 text-gray-600">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* ---------- Demo ---------- */}
      <section id="demo" className="bg-brand-50 py-16">
        <div className="mx-auto max-w-xl px-4 text-center">
          <h2 className="text-3xl font-bold">Book a free demo</h2>
          <p className="mt-2 text-gray-600">15 minutes. We&apos;ll show you a reply written in your voice, using your real enquiries.</p>
          <div className="mt-8 rounded-2xl bg-white p-6 shadow-sm">
            <DemoForm />
          </div>
        </div>
      </section>

      <footer className="mx-auto flex w-full max-w-6xl flex-wrap justify-between gap-3 px-4 py-8 text-sm text-gray-500">
        <span>© {new Date().getFullYear()} Nettrack</span>
        <span className="flex gap-4">
          <Link href="/privacy" className="underline">Privacy</Link>
          <Link href="/terms" className="underline">Terms</Link>
          <Link href="/login" className="underline">Client login</Link>
        </span>
      </footer>
    </div>
  );
}
