import type { Metadata, Viewport } from "next";
import "./globals.css";

// The site's address (used for link previews on WhatsApp, Facebook, LinkedIn etc.).
const siteUrl = (process.env.APP_URL || process.env.URL || "http://localhost:3000").replace(/\/$/, "");
const description =
  "Nettrack replies to every wedding enquiry in under 2 minutes, in your voice, and follows up until couples book. Done for you, for UK wedding suppliers.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Nettrack: instant enquiry replies for UK wedding suppliers", template: "%s – Nettrack" },
  description,
  applicationName: "Nettrack",
  openGraph: {
    type: "website",
    siteName: "Nettrack",
    locale: "en_GB",
    title: "Couples book whoever replies first. Make it you.",
    description,
    url: "/",
  },
  twitter: { card: "summary_large_image", title: "Couples book whoever replies first. Make it you.", description },
  appleWebApp: { title: "Nettrack", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#7c3aed" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
