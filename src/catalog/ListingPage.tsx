import { notFound } from "next/navigation";

import { canSeePrices, getViewer } from "@/auth/viewer";

import { getCategoryTree } from "./categories";
import { CategoryListing } from "./CategoryListing";
import { listingFrom } from "./listingQuery";
import { ListingNavigation } from "./ListingNavigation";
import { CATEGORY_PAGE_SIZE, getListing } from "./products";

// The catalog or one of its categories, with the page's cards, order and filters. The route components are not async,
// for the shell to prerender: they read the URL here, inside their Suspense boundary.
export async function ListingPage({
  params,
  searchParams,
}: {
  params?: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // The category tree does not depend on the viewer, so it loads beside it: getListing reads it memoized, not again.
  const [slug, search, viewer] = await Promise.all([
    params?.then((route) => route.slug),
    searchParams,
    getViewer(),
    getCategoryTree(),
  ]);
  // Whether the viewer sees prices decides the order, never the URL: a price order from anyone else is the default.
  const prices = canSeePrices(viewer);
  const query = { slug, ...listingFrom(search, prices) };
  const found = await getListing(query);
  // An unknown category, or a page past the last one (checked against the total: PostgREST ignores a huge offset).
  // notFound() runs after the shell was sent, so it answers 200 with noindex: the price of prerendering the shell.
  if (
    !found ||
    query.page > Math.max(1, Math.ceil(found.total / CATEGORY_PAGE_SIZE))
  ) {
    notFound();
  }

  return (
    <ListingNavigation query={query}>
      <CategoryListing {...found} query={query} canSeePrices={prices} />
    </ListingNavigation>
  );
}
