import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page here shows live, logged-in data, so we keep Next.js's simpler
  // "always fresh" behaviour rather than the newer component caching.
  cacheComponents: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        // The public enquiry form is shown inside suppliers' websites, so it may be framed.
        source: "/f/:slug*",
        headers: [{ key: "Content-Security-Policy", value: "frame-ancestors *" }],
      },
      {
        // Everything else must not be framed by other sites (stops click-jacking).
        source: "/((?!f/).*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
