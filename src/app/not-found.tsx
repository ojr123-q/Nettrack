import Link from "next/link";
import { Logo } from "@/components/logo";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-4 py-16 text-center">
      <Link href="/" aria-label="Nettrack home"><Logo size={36} className="text-2xl" /></Link>
      <h1 className="mb-2 mt-8 text-2xl font-bold">Page not found</h1>
      <p className="mb-6 text-gray-600">The link may be out of date, or you might not have access to this page.</p>
      <div className="flex justify-center gap-4 text-sm font-semibold">
        <Link href="/" className="underline">Home page</Link>
        <Link href="/dashboard" className="underline">Your dashboard</Link>
      </div>
    </main>
  );
}
