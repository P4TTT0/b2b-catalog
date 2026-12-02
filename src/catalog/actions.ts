"use server";

import type { ListingFilters } from "./listingQuery";
import type { Product } from "./product";
import { countProducts, getSuggestions } from "./products";
import { searchFrom } from "./search";

const MAX_SLUG_LENGTH = 100;

// The live count of the filter sheet. It reads with the caller's own session, like the listing, and returns a number
// only: no prices and no order. A server action is a public endpoint, so its argument is whatever a client posts.
export async function countListing({
  slug,
  q,
  offers,
  news,
}: ListingFilters): Promise<number> {
  if (
    slug !== undefined &&
    (typeof slug !== "string" || slug.length > MAX_SLUG_LENGTH)
  ) {
    return 0;
  }
  return countProducts({
    slug,
    q: searchFrom(q),
    offers: offers === true,
    news: news === true,
  });
}

// The search panel's product suggestions, read with the caller's session: prices only reach approved clients.
export async function suggestProducts(q: unknown): Promise<Product[]> {
  const search = searchFrom(q);
  return search ? getSuggestions(search, 5) : [];
}

// "Podría interesarte" in the search panel: the first five products of the catalog's own order (on sale, then new)
// that can be ordered. Sold out depends on the variants too, so it is filtered after reading, from a few more.
export async function featuredProducts(): Promise<Product[]> {
  const products = await getSuggestions(undefined, 12);
  return products.filter((product) => !product.soldOut).slice(0, 5);
}
