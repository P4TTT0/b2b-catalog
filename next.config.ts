import type { NextConfig } from "next";

const TURNSTILE = "https://challenges.cloudflare.com";

// The browser loads only the site itself and Turnstile: photos come through /_next/image, Supabase is reached only
// from the server, and the photo upload previews are blob: URLs. Scripts and styles keep 'unsafe-inline' because
// Next.js inlines its bootstrap scripts and server-rendered style attributes; a nonce would make every page dynamic,
// against cacheComponents. React needs eval only in development, for its debugging tools.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${TURNSTILE}${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  "connect-src 'self'",
  `frame-src ${TURNSTILE}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  // No page frames another of the site, so no one may frame it (clickjacking on the login and the admin).
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  // Stops `next dev` from appending its own block to AGENTS.md.
  agentRules: false,
  cacheComponents: true,
  // On every response.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=()",
          },
          // Without includeSubDomains: the client's other subdomains are not ours to force onto HTTPS.
          { key: "Strict-Transport-Security", value: "max-age=63072000" },
        ],
      },
    ];
  },
  images: {
    // Product photos come from the public Supabase Storage bucket.
    remotePatterns: process.env.NEXT_PUBLIC_SUPABASE_URL
      ? [
          new URL(
            `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/**`,
          ),
        ]
      : [],
    // The local stack serves Storage from 127.0.0.1, which Next.js blocks by default.
    dangerouslyAllowLocalIP: process.env.NODE_ENV === "development",
  },
  partialPrefetching: true,
  // Bundling react-pdf is a known source of renderer errors: load it from node_modules at runtime.
  serverExternalPackages: ["@react-pdf/renderer"],
  // The note's font and logo are read from disk when it is drawn, which the build's file tracing cannot see. The
  // note is drawn by the PDF route and, for the distributor's email, by the send action that runs in the cart page.
  outputFileTracingIncludes: {
    "/pedidos/[id]/nota.pdf": ["./src/orders/note/**/*"],
    "/pedido": ["./src/orders/note/**/*"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
