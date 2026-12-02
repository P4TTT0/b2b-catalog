import type { MetadataRoute } from "next";

import { siteUrl } from "@/catalog/seo";

// The catalog is public; the account, the cart, the orders and the admin are not worth crawling. "/pedido" also
// covers "/pedidos".
const PRIVATE_PATHS = [
  "/admin",
  "/api/",
  "/auth/",
  "/ingresar",
  "/registro",
  "/recuperar",
  "/pedido",
];

// AI assistants are welcome, so they can find the distributor and cite it: training and search crawlers alike.
// Named on purpose, so the choice is explicit. A crawler that matches its own group ignores "*", hence the same paths.
const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
];

export default function robots(): MetadataRoute.Robots {
  const url = siteUrl();
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: PRIVATE_PATHS },
      { userAgent: AI_CRAWLERS, allow: "/", disallow: PRIVATE_PATHS },
    ],
    sitemap: url && `${url}/sitemap.xml`,
  };
}
