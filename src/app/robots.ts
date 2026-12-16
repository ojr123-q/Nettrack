/** Tells Google what to show: the public pages only, never the logged-in area or private links. */
import type { MetadataRoute } from "next";

const siteUrl = (process.env.APP_URL || process.env.URL || "http://localhost:3000").replace(/\/$/, "");

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/privacy", "/terms"],
      disallow: ["/api/", "/dashboard", "/pipeline", "/enquiries", "/clients", "/reports", "/logs", "/ideas", "/settings", "/billing", "/r/", "/rv/", "/u/", "/pay/", "/f/", "/setup", "/auth/"],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
