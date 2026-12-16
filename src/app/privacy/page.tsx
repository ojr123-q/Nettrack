/**
 * Privacy notice (UK GDPR). This is a STARTING POINT, not legal advice:
 * have it checked by a solicitor or a GDPR consultant before you go live.
 */
import Link from "next/link";
import { Logo } from "@/components/logo";

export const metadata = { title: "Privacy notice" };

export default function PrivacyPage() {
  const company = process.env.COMPANY_NAME || "Nettrack";
  const contact = process.env.PRIVACY_CONTACT_EMAIL || process.env.ADMIN_EMAIL || "privacy@example.co.uk";
  return (
    <main className="mx-auto w-full max-w-2xl space-y-4 px-4 py-10 text-[15px] leading-relaxed [&_h2]:mt-6 [&_h2]:text-lg [&_h2]:font-bold">
      <Link href="/" aria-label="Home"><Logo size={30} className="text-xl" /></Link>
      <h1 className="text-3xl font-bold">Privacy notice</h1>
      <p>Last updated: {new Date().getFullYear()}</p>
      <p>
        {company} provides an enquiry-handling service to UK wedding suppliers (DJs, photographers, florists and others).
        When you enquire with a supplier who uses {company}, <strong>the supplier is the data controller</strong> of your
        details, and {company} processes them <strong>on the supplier&apos;s behalf</strong> as a data processor.
      </p>
      <h2>What we hold</h2>
      <p>Your name, email, phone number (if given), wedding date, venue, guest numbers, budget and your message, plus the emails exchanged about your enquiry. Some suppliers also use {company} for texts and calls: then we also hold the text messages exchanged with you, and, if you ring the supplier and they miss your call, your phone number and the time you called (never a recording of the call).</p>
      <h2>Why</h2>
      <p>To reply to your enquiry quickly, send a small number of follow-up emails about it, and (after your wedding, if you booked) ask for a review. The lawful basis is the supplier&apos;s legitimate interest in responding to an enquiry you made, and steps taken at your request before a contract.</p>
      <h2>Emails and opting out</h2>
      <p>We only email people who contacted the supplier first, or who were their customers. Every follow-up and review email has an unsubscribe link, and we respect it permanently. If a supplier texts you, you can reply STOP at any time and they will never text you through {company} again. If you call and they can&apos;t answer, you may get one short text asking whether you&apos;re enquiring about a wedding.</p>
      <h2>AI</h2>
      <p>Replies are drafted with the help of an AI service (Anthropic) using your enquiry and the supplier&apos;s own information. Depending on the supplier&apos;s settings, the supplier reviews replies before they are sent.</p>
      <h2>Where your data is stored</h2>
      <p>Our database is hosted in the UK/EU (Supabase, London region). Some service providers we use (Anthropic for AI drafting, Resend for email delivery, Twilio for texts and calls, Netlify for hosting) may process data in the USA under appropriate safeguards such as the UK International Data Transfer Addendum or the UK–US data bridge.</p>
      <h2>How long we keep it</h2>
      <p>Enquiry data is kept for as long as the supplier needs it for the enquiry and any booking, and is deleted on request.</p>
      <h2>Wedding suppliers and website visitors</h2>
      <p>
        If you ask for a demo on our website, {company} is the data controller of your name, business name, email, phone
        and message. We use them only to arrange and follow up the demo (legitimate interest) and delete them after 12 months
        if you don&apos;t become a client. If you subscribe, payments are handled by Stripe: {company} never sees or stores
        your card details. We keep billing records (plan, payment status, invoices) for as long as the law requires,
        usually 6 years.
      </p>
      <h2>Your rights</h2>
      <p>You can ask to see, correct or delete your data, or object to how it is used. Contact the supplier you enquired with, or us at <a className="underline" href={`mailto:${contact}`}>{contact}</a>, and we will help. You can also complain to the Information Commissioner&apos;s Office (ico.org.uk).</p>
    </main>
  );
}
