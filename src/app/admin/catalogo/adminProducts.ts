import { io } from "next/cache";

import { createSessionClient } from "@/auth/sessionClient";
import { argentinaToday } from "@/catalog/argentinaToday";
import { getCategoryTree } from "@/catalog/categories";
import { scopeOf } from "@/catalog/categoryTree";
import { byPosition, imageUrl } from "@/catalog/products";
import { searchWords } from "@/catalog/search";

import { mostCommon } from "./mostCommon";
import {
  NO_CATEGORY,
  PILLS,
  visibleQuery,
  type CatalogQuery,
  type Pill,
} from "./catalogQuery";

const SEARCH_HEADER = "x-catalog-search";

export type AdminProductRow = {
  code: string;
  name: string;
  // The shop category; null while the product has none, so the site hides it.
  categoryId: string | null;
  price: number | null;
  // The price while the product is on sale, under the list price.
  salePrice: number | null;
  soldOut: boolean;
  forReview: boolean;
  isNew: boolean;
  onSale: boolean;
  // The photos by position: the first is the main one.
  photoUrls: string[];
};

type ImageRecord = { id: string; path: string; position: number };

type RowRecord = {
  code: string;
  name: string;
  sold_out: boolean;
  product_reviews: { previous_name: string } | null;
  new_until: string | null;
  discount_percent: number | null;
  category_id: string | null;
  product_images: ImageRecord[];
  product_prices: { price: number; sale_price: number | null } | null;
};

const rowColumns =
  "code, name:shown_name, sold_out, product_reviews(previous_name), new_until, discount_percent, category_id, product_images(id, path, position), product_prices(price, sale_price)";

// The counters only need the embed to filter on "no photo": an embedded is-null filter needs it in the select.
const countColumns = "code, product_images(id), product_reviews(product_id)";

type Client = Awaited<ReturnType<typeof createSessionClient>>;

// What the list, its page and every counter share: the search, the category and the column filters. The unlisted view
// is Ventas 32's decision and read only, so only the search narrows it. Without a category a product is listed but the
// site hides it, so that view starts from the listed products and every other one from what the site shows. A product
// is new through its "new until" day, in Argentina's date (today).
function filtered(
  client: Client,
  tree: CategoryNode[],
  query: CatalogQuery,
  today: string,
  columns: string,
  head: boolean,
) {
  let rows = client.from("products").select(columns, { count: "exact", head });
  const words = query.q ? searchWords(query.q) : [];
  for (const word of words) rows = rows.ilike("search_text", `%${word}%`);
  // For the match_rank computed field, which takes only the row: it reads the search from this header.
  if (words.length > 0) rows = rows.setHeader(SEARCH_HEADER, words.join(" "));
  if (query.unlisted) return rows.eq("is_listed", false);

  if (query.category === NO_CATEGORY) {
    rows = rows.eq("is_listed", true).is("category_id", null);
  } else {
    rows = rows.eq("is_active", true);
    // An unknown category slug narrows nothing.
    const ids = query.category && scopeOf(tree, query.category)?.ids;
    if (ids) rows = rows.in("category_id", ids);
  }
  if (query.photo) {
    rows =
      query.photo === "sin"
        ? rows.is("product_images", null)
        : rows.not("product_images", "is", null);
  }
  if (query.sale) {
    rows =
      query.sale === "si"
        ? rows.not("discount_percent", "is", null)
        : rows.is("discount_percent", null);
  }
  if (query.soldOut) rows = rows.eq("sold_out", query.soldOut === "si");
  if (query.review) rows = rows.not("product_reviews", "is", null);
  if (query.novelty) rows = rows.gte("new_until", today);
  return rows;
}

type CategoryNode = Awaited<ReturnType<typeof getCategoryTree>>[number];

export type CatalogCounts = Record<Pill["id"] | "visible" | "unlisted", number>;

export type CatalogPage = {
  rows: AdminProductRow[];
  // The product just before the first row of the page and the one just after the last, if any: the drawer's arrows
  // cross the page with them.
  before?: { code: string };
  after?: { code: string };
  // The rows of the current view, all pages.
  total: number;
  counts: CatalogCounts;
  categories: { slug: string; name: string; depth: 0 | 1 }[];
};

function toRow(row: RowRecord, today: string): AdminProductRow {
  return {
    code: row.code,
    name: row.name,
    categoryId: row.category_id,
    price: row.product_prices?.price ?? null,
    salePrice:
      row.discount_percent !== null
        ? (row.product_prices?.sale_price ?? null)
        : null,
    soldOut: row.sold_out,
    forReview: row.product_reviews !== null,
    isNew: row.new_until !== null && row.new_until >= today,
    onSale: row.discount_percent !== null,
    photoUrls: byPosition(row.product_images).map((image) =>
      imageUrl(image.path),
    ),
  };
}

// Server only. The admin's session reads every product, active or not (RLS), with prices. An unknown category slug
// narrows nothing.
export async function getCatalogPage(
  query: CatalogQuery,
): Promise<CatalogPage> {
  await io();
  const [tree, client] = await Promise.all([
    getCategoryTree(),
    createSessionClient(),
  ]);
  const today = argentinaToday();
  const { order } = query;
  const from = (query.page - 1) * query.pageSize;
  // One more row on each side, only to know the neighbours of the first and the last.
  const start = Math.max(0, from - 1);
  let list = filtered(client, tree, query, today, rowColumns, false);
  // A column the admin chose replaces the match rank; products without a price go last either way.
  if (order?.column === "price") {
    list = list.order("product_prices(price)", {
      ascending: !order.descending,
      nullsFirst: false,
    });
  } else if (!order && query.q) {
    list = list.order("match_rank");
  }
  const listing = list
    .order("shown_name", {
      ascending: order?.column !== "name" || !order.descending,
    })
    .order("code")
    .range(start, from + query.pageSize)
    .overrideTypes<RowRecord[], { merge: false }>();

  // Each counter is the view you would get with the current filters and its own condition.
  const count = (view: CatalogQuery) =>
    filtered(client, tree, view, today, countColumns, true);
  const [page, visible, unlisted, ...byPill] = await Promise.all([
    listing,
    count(visibleQuery(query)),
    count({ ...query, unlisted: true }),
    ...PILLS.map((pill) =>
      count({ ...query, ...pill.narrows, unlisted: false }),
    ),
  ]);
  for (const result of [visible, unlisted, ...byPill]) {
    if (result.error) throw result.error;
  }
  // A page past the last one: PostgREST answers with an error instead of an empty list.
  if (page.error && page.error.code !== "PGRST103") throw page.error;

  // The listing counts every row of the view. A page past the last one has no count: ask for it.
  const total = page.error
    ? ((await count(query)).count ?? 0)
    : (page.count ?? 0);

  const counts = {
    visible: visible.count ?? 0,
    unlisted: unlisted.count ?? 0,
    ...Object.fromEntries(
      PILLS.map((pill, index) => [pill.id, byPill[index].count ?? 0]),
    ),
  } as CatalogCounts;
  // The page window is [from, from + size): what lies outside it is the neighbours.
  const fetched = page.error ? [] : page.data;
  const window = fetched.slice(from - start, from - start + query.pageSize);
  const before = from > 0 ? fetched[0] : undefined;
  const after = fetched[from - start + query.pageSize];
  return {
    rows: window.map((row) => toRow(row, today)),
    before: window.length > 0 ? before : undefined,
    after,
    total,
    counts,
    categories: tree.flatMap((node) => [
      { slug: node.slug, name: node.name, depth: 0 as const },
      ...node.children.map((child) => ({
        slug: child.slug,
        name: child.name,
        depth: 1 as const,
      })),
    ]),
  };
}

export type AdminProductDetail = {
  code: string;
  originalName: string;
  displayName: string | null;
  previousName: string | null;
  description: string | null;
  minQuantity: number;
  step: number;
  newUntil: string | null;
  soldOut: boolean;
  isListed: boolean;
  // The management system's rubro and subrubro names: information only, never the shop category.
  rubro: string | null;
  subrubro: string | null;
  // The category most products with the same rubro and subrubro are filed under; set only while this one has none.
  suggestedCategoryId: string | null;
  // The shop category the admin filed the product under; null until it has one.
  categoryId: string | null;
  // Null when the product has no price row: there is no sale price to set.
  price: number | null;
  salePrice: number | null;
  // The last day the offer counts (YYYY-MM-DD); null without a sale price or when it never ends.
  saleUntil: string | null;
  // In display order, the first is the main one.
  images: { id: string; url: string }[];
  variants: { id: string; name: string; soldOut: boolean }[];
};

type DetailRecord = {
  code: string;
  name: string;
  display_name: string | null;
  product_reviews: { previous_name: string } | null;
  description: string | null;
  min_quantity: number;
  step: number;
  new_until: string | null;
  sold_out: boolean;
  is_listed: boolean;
  rubro_code: string | null;
  rubro_name: string | null;
  subrubro_code: string | null;
  subrubro_name: string | null;
  category_id: string | null;
  product_prices: {
    price: number;
    sale_price: number | null;
    sale_until: string | null;
  } | null;
  product_images: ImageRecord[];
  variants: {
    id: string;
    name: string;
    is_sold_out: boolean;
    position: number;
  }[];
};

// The category the other products of the same rubro and subrubro are mostly filed under, if any is.
async function suggestCategory(
  client: Client,
  product: {
    code: string;
    rubro_code: string | null;
    subrubro_code: string | null;
  },
) {
  if (!product.rubro_code) return null;
  let query = client
    .from("products")
    .select("category_id")
    .eq("rubro_code", product.rubro_code)
    .neq("code", product.code)
    .not("category_id", "is", null);
  query = product.subrubro_code
    ? query.eq("subrubro_code", product.subrubro_code)
    : query.is("subrubro_code", null);
  // Counted here, not in SQL: a subrubro has about a hundred products at most, far under PostgREST's 1000-row cap.
  // The order makes a tie resolve the same way every time.
  const { data, error } = await query
    .order("category_id")
    .overrideTypes<{ category_id: string }[], { merge: false }>();
  if (error) throw error;
  return mostCommon(data.map((row) => row.category_id));
}

// One product for the side panel, by its exact code. Null when it does not exist.
export async function getAdminProduct(
  code: string,
): Promise<AdminProductDetail | null> {
  await io();
  const client = await createSessionClient();
  const { data, error } = await client
    .from("products")
    .select(
      "code, name, display_name, description, min_quantity, step, new_until, sold_out, is_listed, rubro_code, rubro_name, subrubro_code, subrubro_name, category_id, product_prices(price, sale_price, sale_until), product_images(id, path, position), product_reviews(previous_name), variants(id, name, is_sold_out, position)",
    )
    .eq("code", code)
    .maybeSingle<DetailRecord>();
  if (error) throw error;
  if (!data) return null;
  const suggestedCategoryId = data.category_id
    ? null
    : await suggestCategory(client, data);
  return {
    code: data.code,
    originalName: data.name,
    displayName: data.display_name,
    previousName: data.product_reviews?.previous_name ?? null,
    description: data.description,
    minQuantity: data.min_quantity,
    step: data.step,
    newUntil: data.new_until,
    soldOut: data.sold_out,
    isListed: data.is_listed,
    rubro: data.rubro_name,
    subrubro: data.subrubro_name,
    suggestedCategoryId,
    categoryId: data.category_id,
    price: data.product_prices?.price ?? null,
    salePrice: data.product_prices?.sale_price ?? null,
    saleUntil: data.product_prices?.sale_until ?? null,
    images: byPosition(data.product_images).map((image) => ({
      id: image.id,
      url: imageUrl(image.path),
    })),
    variants: byPosition(data.variants).map((variant) => ({
      id: variant.id,
      name: variant.name,
      soldOut: variant.is_sold_out,
    })),
  };
}
