import { io } from "next/cache";
import { cache } from "react";

import { argentinaToday } from "./argentinaToday";
import {
  getCategoryTree,
  type CategoryNode,
  type Subcategory,
} from "./categories";
import {
  PRODUCT_CATEGORY_EMBED,
  resolveCategory,
  scopeOf,
  type ProductCategory,
} from "./categoryTree";
import type { ListingFilters, ListingQuery } from "./listingQuery";
import type { Product } from "./product";
import { searchWords } from "./search";
import { getCatalogClient, getClient } from "./supabase";

export type Variant = { name: string; soldOut: boolean };

export type ProductDetail = Product & {
  // The product's own category when it is a subcategory: shown on the product page only.
  subcategory?: Subcategory;
  description?: string;
  imageUrls: string[];
  variants: Variant[];
};

// What a product card needs. product_prices is null for viewers who cannot see prices;
// discount_percent is public, computed by the database.
export type ProductCardRow = {
  code: string;
  name: string;
  min_quantity: number;
  step: number;
  is_sold_out: boolean;
  new_until: string | null;
  discount_percent: number | null;
  category: ProductCategory;
  variants: { name: string; is_sold_out: boolean; position: number }[];
  product_images: { path: string; position: number }[];
  product_prices: { price: number; active_sale_price: number | null } | null;
};

export type ProductRow = ProductCardRow & {
  description: string | null;
  category_id: string;
};

export const productCardColumns = `code, name:shown_name, min_quantity, step, is_sold_out, new_until, discount_percent, ${PRODUCT_CATEGORY_EMBED}, variants(name, is_sold_out, position), product_images(path, position), product_prices(price, active_sale_price)`;

const productColumns = `${productCardColumns}, description, category_id`;

// The public queries filter active products themselves: the admin session also reads the ones that are not, and
// the catalog uses it. RLS hides prices from anyone who is not an approved client.
// The URL carries the code in lowercase: an exact match on code_lower, so no LIKE wildcards and one URL per product.
// Memoized per request: the page and its metadata read the same product once.
export const getProduct = cache(async function getProduct(
  code: string,
): Promise<{ product: ProductDetail; related: Product[] } | null> {
  await io();
  const client = await getCatalogClient();
  const { data, error } = await client
    .from("products")
    .select(productColumns)
    .eq("is_active", true)
    .eq("code_lower", code)
    .maybeSingle<ProductRow>();
  if (error) throw error;
  if (!data) return null;

  const { data: others, error: relatedError } = await client
    .from("products")
    .select(productCardColumns)
    .eq("is_active", true)
    .eq("category_id", data.category_id)
    .neq("code", data.code)
    .order("shown_name")
    .limit(4)
    .returns<ProductCardRow[]>();
  if (relatedError) throw relatedError;

  const today = argentinaToday();
  return {
    product: toProductDetail(data, today, imageUrl),
    related: others.map((row) => toProduct(row, today, imageUrl)),
  };
});

export const CATEGORY_PAGE_SIZE = 24;

type CatalogClient = Awaited<ReturnType<typeof getCatalogClient>>;

type Listing = {
  category?: CategoryNode;
  subcategory?: Subcategory;
  categories: CategoryNode[];
  products: Product[];
  total: number;
};

// The products a listing shows, before order and page. The page and the live count of the filter sheet both use it,
// so the count is always the number of products the listing will show.
function matching(
  client: CatalogClient,
  ids: string[] | undefined,
  { q, offers, news }: Pick<ListingFilters, "q" | "offers" | "news">,
  { head = false } = {},
) {
  let query = client
    .from("products")
    .select(head ? "code" : productCardColumns, { count: "exact", head })
    .eq("is_active", true);
  if (ids) query = query.in("category_id", ids);
  if (offers) query = query.not("discount_percent", "is", null);
  if (news) query = query.gte("new_until", argentinaToday());
  // Every word must appear somewhere in the name or the code (the search_text computed field), in any order.
  const words = q ? searchWords(q) : [];
  for (const word of words) {
    query = query.ilike("search_text", `%${word}%`);
  }
  // For the match_rank computed field, which takes only the row: it reads the search from this header.
  if (words.length > 0) query = query.setHeader(SEARCH_HEADER, words.join(" "));
  return query;
}

const SEARCH_HEADER = "x-catalog-search";

// One page of the active products of a category (its subcategories included), or of the whole catalog without a slug.
// Null when the category does not exist.
export async function getListing({
  slug,
  sort,
  page,
  ...filters
}: ListingQuery): Promise<Listing | null> {
  await io();
  const [categories, client] = await Promise.all([
    getCategoryTree(),
    getCatalogClient(),
  ]);
  const scope = slug ? scopeOf(categories, slug) : undefined;
  if (slug && !scope) return null;

  const from = (page - 1) * CATEGORY_PAGE_SIZE;
  let query = matching(client, scope?.ids, filters);
  // "relevantes": with a search, the best matches first (the match_rank computed field: exact code, name that starts
  // with it, a word that starts with it, the rest). Then available before sold out, and within each on sale, then
  // new, then the rest (the relevance computed field), newest first within each.
  if (sort === "relevantes") {
    if (filters.q) query = query.order("match_rank");
    query = query.order("relevance");
  }
  // The price orders need the session of an approved client (the page only accepts them from one): for anyone
  // else price_to_pay is null or not callable, never a price.
  if (sort === "menor-precio" || sort === "mayor-precio") {
    query = query.order("price_to_pay", {
      ascending: sort === "menor-precio",
      nullsFirst: false,
    });
  }
  const {
    data: rows,
    count,
    error,
  } = await query
    .order(sort === "nombre" ? "shown_name" : "created_at", {
      ascending: sort === "nombre",
    })
    // Ties keep a stable order, so a product never shows on two pages.
    .order("code")
    .range(from, from + CATEGORY_PAGE_SIZE - 1)
    .overrideTypes<ProductCardRow[], { merge: false }>();
  const base = {
    category: scope?.category,
    subcategory: scope?.subcategory,
    categories,
  };
  // A page past the last one: PostgREST answers with an error instead of an empty list.
  if (error?.code === "PGRST103") return { ...base, products: [], total: 0 };
  if (error) throw error;

  const today = argentinaToday();
  return {
    ...base,
    products: rows.map((row) => toProduct(row, today, imageUrl)),
    total: count ?? 0,
  };
}

// How many products a category and switches would list. 0 for an unknown category.
export async function countProducts({
  slug,
  ...filters
}: ListingFilters): Promise<number> {
  await io();
  const scope = slug ? scopeOf(await getCategoryTree(), slug) : undefined;
  if (slug && !scope) return 0;

  const { count, error } = await matching(
    await getCatalogClient(),
    scope?.ids,
    filters,
    { head: true },
  );
  if (error) throw error;
  return count ?? 0;
}

// The first products a search finds, or of the whole catalog without one, in the listing's "relevantes" order (the
// best matches, then on sale, then new): the search view's suggestions.
export async function getSuggestions(
  q: string | undefined,
  limit: number,
): Promise<Product[]> {
  await io();
  const query = matching(await getCatalogClient(), undefined, {
    q,
    offers: false,
    news: false,
  });
  const { data, error } = await (q ? query.order("match_rank") : query)
    .order("relevance")
    .order("created_at", { ascending: false })
    .order("code")
    .limit(limit)
    .overrideTypes<ProductCardRow[], { merge: false }>();
  if (error) throw error;

  const today = argentinaToday();
  return data.map((row) => toProduct(row, today, imageUrl));
}

// Derived rules from docs/DATABASE.md: computed when reading, never stored.
export function toProduct(
  row: ProductCardRow,
  today: string,
  urlOf: (path: string) => string,
): Product {
  const hasVariants = row.variants.length > 0;
  const firstImage = byPosition(row.product_images)[0];
  return {
    code: row.code,
    name: row.name,
    href: `/productos/${row.code.toLowerCase()}`,
    category: resolveCategory(row.category).category,
    price: row.product_prices?.price,
    salePrice: row.product_prices?.active_sale_price ?? undefined,
    discountPercent: row.discount_percent ?? undefined,
    minQuantity: row.min_quantity,
    step: row.step,
    imageUrl: firstImage && urlOf(firstImage.path),
    hasVariants,
    // With variants, the product is sold out only when every variant is.
    soldOut: hasVariants
      ? row.variants.every((v) => v.is_sold_out)
      : row.is_sold_out,
    // A product that is both on sale and new shows the offer. ISO dates compare as text.
    badge:
      row.discount_percent !== null
        ? "oferta"
        : row.new_until && row.new_until >= today
          ? "nuevo"
          : undefined,
  };
}

export function toProductDetail(
  row: ProductRow,
  today: string,
  urlOf: (path: string) => string,
): ProductDetail {
  return {
    ...toProduct(row, today, urlOf),
    subcategory: resolveCategory(row.category).subcategory,
    description: row.description ?? undefined,
    imageUrls: byPosition(row.product_images).map((image) => urlOf(image.path)),
    variants: byPosition(row.variants).map((v) => ({
      name: v.name,
      soldOut: v.is_sold_out,
    })),
  };
}

export function imageUrl(path: string) {
  return getClient().storage.from("product-images").getPublicUrl(path).data
    .publicUrl;
}

export function byPosition<T extends { position: number }>(items: T[]) {
  return [...items].sort((a, b) => a.position - b.position);
}
