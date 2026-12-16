/** Temporary home page. The full public landing page with pricing comes in Phase 3. */
import Link from "next/link";
import { buttonClass } from "@/components/ui";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-5 px-4 py-16">
      <h1 className="text-4xl font-bold text-brand-700">Nettrack</h1>
      <p className="text-lg text-gray-700">
        Couples message 5–10 wedding suppliers and book whoever replies first. Nettrack replies to every enquiry in
        under 2 minutes, in your voice, follows up until they book, and asks for reviews.
      </p>
      <div className="flex gap-3">
        <Link href="/login" className={buttonClass("primary")}>Log in</Link>
        <Link href="/privacy" className={buttonClass("secondary")}>Privacy</Link>
      </div>
    </main>
  );
}
