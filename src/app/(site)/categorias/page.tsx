import type { Metadata } from "next";

import { ListingPage } from "@/catalog/ListingPage";
import { searchRobots } from "@/catalog/seo";

// Navigations into the listing wait for the server on purpose: the previous results stay on screen instead of a
// skeleton (see layout.tsx). Opts out of Next's instant navigation warnings, not of any behavior.
export const instant = false;

// Filters, order and page all share one canonical: the whole catalog.
export async function generateMetadata({
  searchParams,
}: PageProps<"/categorias">): Promise<Metadata> {
  const { q } = await searchParams;
  return {
    title: "Catálogo",
    alternates: { canonical: "/categorias" },
    robots: searchRobots(q),
  };
}

export default function CatalogPage({
  searchParams,
}: PageProps<"/categorias">) {
  return <ListingPage searchParams={searchParams} />;
}
