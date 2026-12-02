import type { Metadata } from "next";

import { instagramUrl, type SiteSettings } from "@/settings/siteSettings";

import type { ProductDetail } from "./products";

export const SITE_NAME = "Distribuidora Lionel";

export const SITE_DESCRIPTION =
  "Distribuidora mayorista de artículos de librería escolar y de oficina, con más de 25 años en el rubro. Registrá tu comercio para ver los precios y hacer pedidos.";

// The preview of a shared link without a photo of its own (public/brand/og.png, see docs/BRAND.md).
export const SHARE_IMAGE = {
  url: "/brand/og.png",
  width: 1200,
  height: 630,
  alt: SITE_NAME,
};

// A page that sets openGraph replaces the layout's whole object, so each one spreads this first.
export const OPEN_GRAPH: Metadata["openGraph"] = {
  siteName: SITE_NAME,
  locale: "es_AR",
  type: "website",
  images: [SHARE_IMAGE],
};

// The public origin, without a trailing slash. Absent at build time, when nothing needs it.
export function siteUrl() {
  return process.env.SITE_URL?.replace(/\/$/, "");
}

// Search results are endless variations of the listing: kept out of the index, links still followed.
export function searchRobots(q: unknown): Metadata["robots"] {
  return q ? { index: false, follow: true } : undefined;
}

// schema.org data for the company, on the home page.
export function organizationData(settings: SiteSettings | null) {
  const url = siteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    description: SITE_DESCRIPTION,
    url,
    // PNG: not every reader of schema.org data takes SVG.
    logo: url && `${url}/brand/logo.png`,
    email: settings?.email,
    sameAs: settings?.instagram
      ? [instagramUrl(settings.instagram)]
      : undefined,
  };
}

// schema.org data for a product. Without offers on purpose: prices are private, so no rich result shows one.
export function productData(product: ProductDetail) {
  const url = siteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    sku: product.code,
    description: product.description,
    image: product.imageUrls,
    category: product.subcategory?.name ?? product.category.name,
    url: url && `${url}${product.href}`,
  };
}
