/**
 * The frame around every logged-in page: top bar + navigation.
 * Anyone not logged in is sent to /login.
 */
import { Logo } from "@/components/logo";
import Link from "next/link";
import { requireViewer } from "@/lib/auth";
import { env } from "@/lib/env";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const viewer = await requireViewer();
  const links = viewer.isAdmin
    ? [
        ["/dashboard", "Dashboard"],
        ["/pipeline", "Pipeline"],
        ["/enquiries/new", "Add enquiry"],
        ["/reports", "Reports"],
        ["/ideas", "Ideas"],
        ["/clients/new", "New client"],
        ["/logs", "Logs"],
      ]
    : [
        ["/dashboard", "Home"],
        ["/pipeline", "Enquiries"],
        ["/reports", "Reports"],
        ["/ideas", "Content ideas"],
        ["/settings", "My details"],
        ["/billing", "Billing"],
      ];
  return (
    <>
      {env.testMode && (
        <div className="bg-amber-400 px-4 py-1 text-center text-sm font-semibold text-amber-950">
          TEST MODE: all emails go to {env.testEmail || "(TEST_EMAIL not set)"}
        </div>
      )}
      <header className="sticky top-0 z-10 border-b border-gray-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2">
          <Link href="/dashboard" aria-label="Nettrack dashboard"><Logo size={26} className="text-lg" /></Link>
          <form action="/auth/signout" method="post">
            <button className="text-sm text-gray-500 underline">Log out</button>
          </form>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-2 pb-2">
          {links.map(([href, label]) => (
            <Link key={href} href={href} className="whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-brand-50">
              {label}
            </Link>
          ))}
        </nav>
      </header>
      {children}
    </>
  );
}
