/**
 * Terms of Service for clients (wedding suppliers). A STARTING POINT, not legal
 * advice: have it checked by a solicitor before you rely on it. The fuller
 * version with notes for the solicitor is docs/terms-of-service.md.
 * Prices come from src/lib/plans.ts so they're always right.
 */
import Link from "next/link";
import { Logo } from "@/components/logo";
import { annualPence, PLANS } from "@/lib/plans";
import { formatPounds } from "@/lib/types";

export const metadata = { title: "Terms of service" };

export default function TermsPage() {
  const company = process.env.COMPANY_NAME || "Nettrack";
  const legalName = process.env.LEGAL_NAME; // e.g. "Oliver Smith" or "Nettrack Ltd"
  const address = process.env.BUSINESS_ADDRESS; // optional
  const contact = process.env.PRIVACY_CONTACT_EMAIL || process.env.ADMIN_EMAIL || "";
  const price = (id: "starter" | "pro") =>
    `${formatPounds(PLANS[id].monthlyPence)} a month or ${formatPounds(annualPence(id))} a year`;

  return (
    <main className="mx-auto w-full max-w-2xl space-y-4 px-4 py-10 text-[15px] leading-relaxed [&_h2]:mt-6 [&_h2]:text-lg [&_h2]:font-bold">
      <Link href="/" aria-label="Home"><Logo size={30} className="text-xl" /></Link>
      <h1 className="text-3xl font-bold">Terms of service</h1>
      <p>
        These terms apply to businesses that use {company}
        {legalName ? <>, a service provided by {legalName}{address ? `, ${address}` : ""}</> : null}.
        By signing up you agree to them.
      </p>

      <h2>1. What we provide</h2>
      <p>{company} replies to wedding enquiries on your behalf, sends follow-up emails, asks past customers for reviews, and gives you a dashboard and a monthly report. The Pro plan adds text messages, missed-call text-back and monthly social media content ideas. We set it up for you on one call using the information you give us.</p>

      <h2>2. Your responsibilities</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>Keep your business details accurate: prices, packages, availability rules and links. Replies are written from what you give us.</li>
        <li>In &ldquo;Approve first&rdquo; mode you check each reply before it is sent. If you choose &ldquo;Auto-send&rdquo;, replies go without your review, so check your dashboard regularly.</li>
        <li>Only forward or add enquiries from couples who contacted you, and only add past customers who really booked you. Tell your couples (for example in your privacy notice) that you use a service to reply and to ask for reviews.</li>
        <li>Content ideas are suggestions. Check anything you post before publishing it.</li>
        <li>If you divert calls to a {company} number, any charges from your phone network are yours.</li>
        <li>Keep your login private.</li>
      </ul>

      <h2>3. AI-written replies</h2>
      <p>Replies, follow-ups and content ideas are drafted with artificial intelligence. We use safety checks and you can review replies first, but AI can make mistakes. Bookings, prices and dates are agreed directly between you and the couple, not by an automated reply.</p>

      <h2>4. Fees and payment</h2>
      <p>Starter: {price("starter")}. Pro: {price("pro")}. Payments are taken in advance by Stripe; we never see or store your card details. If a payment fails, Stripe retries and emails you; if it stays unpaid we may pause the service until it&apos;s paid. Nothing is deleted while paused. We&apos;ll give at least 30 days&apos; notice of any price change.</p>

      <h2>5. Cancelling</h2>
      <p>Monthly plans run month to month and annual plans for 12 months, renewing unless cancelled. Cancel any time from <strong>Manage billing</strong>: the service continues to the end of the period you&apos;ve paid for. We don&apos;t refund part-periods except where the law requires. We may end the agreement with 30 days&apos; notice, or straight away if these terms are seriously or repeatedly broken.</p>

      <h2>6. Data protection</h2>
      <p>For couples&apos; personal data, you are the <strong>data controller</strong> and we are your <strong>data processor</strong>. Our data processing terms form part of this agreement and are available on request. Data is stored in the UK (London). See our <Link href="/privacy" className="underline">privacy notice</Link>. When the agreement ends, we return or delete your data within 30 days.</p>

      <h2>7. Availability and liability</h2>
      <p>We aim to keep the service running at all times but can&apos;t promise it will never be interrupted. Nothing in these terms limits liability that can&apos;t be limited by law. We aren&apos;t liable for lost bookings, lost profits or indirect losses, and our total liability in any 12 months is limited to the fees you paid us in those 12 months.</p>

      <h2>8. General</h2>
      <p>We may update these terms with 30 days&apos; notice by email; if you don&apos;t agree you can cancel before the change. These terms are governed by the law of England and Wales.</p>

      {contact && <p>Questions: <a className="underline" href={`mailto:${contact}`}>{contact}</a></p>}
    </main>
  );
}
