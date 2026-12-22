import { pageFrom } from "@/catalog/listingQuery";
import { searchFrom } from "@/catalog/search";
import { pageSizeFrom } from "@/ui/pageSize";

// The value of ?categoria= for the listed products that have no category (the site hides them). A category slug never
// has an underscore (see categorySlug), so it cannot be one.
export const NO_CATEGORY = "_sin";

// The id of the catalog's table: its cookies and saved widths are named after it.
export const CATALOG_TABLE_ID = "catalog";

// The columns the server can sort by; they are the ids of the table's columns.
const ORDER_COLUMNS = ["name", "price"] as const;

export type CatalogOrder = {
  column: (typeof ORDER_COLUMNS)[number];
  descending: boolean;
};

// What the admin's product table shows. All of it lives in the URL, so a reload and the back button keep the view.
export type CatalogQuery = {
  q?: string;
  // A category slug, or NO_CATEGORY; whether a slug exists is the data layer's business.
  category?: string;
  // With or without photos ("con" / "sin"), on sale or not ("si" / "no"), sold out or not ("si" / "no").
  photo?: "con" | "sin";
  sale?: "si" | "no";
  soldOut?: "si" | "no";
  // Only the products with a pending review.
  review?: true;
  // Only the products still marked new (their "new until" day has not passed).
  novelty?: true;
  // The products Ventas 32 does not list: read only, and never mixed with the other filters (only the search stays).
  unlisted: boolean;
  page: number;
  pageSize: number;
  // The size the user has saved (or the default): the one a link to the first page may leave out of the address.
  preferredPageSize: number;
  // Without it the table keeps its own order: the best match first when searching, then by name and code.
  order?: CatalogOrder;
};

type SearchParams = Record<string, string | string[] | undefined>;

// `savedPageSize` is the cookie that remembers the rows per page; ?por-pagina= wins over it.
export function catalogQueryFrom(
  params: SearchParams,
  savedPageSize?: string,
): CatalogQuery {
  const unlisted = params.estado === "no-listados";
  // Old links carry ?filtro=; each value is now a column filter. An explicit param wins over it.
  const legacy =
    LEGACY_FILTERS[typeof params.filtro === "string" ? params.filtro : ""];
  const category =
    typeof params.categoria === "string" &&
    /^[a-z0-9_-]{1,100}$/.test(params.categoria)
      ? params.categoria
      : undefined;
  const narrowing: Narrowing = {
    category: category ?? legacy?.category,
    photo: choice(params.foto, ["con", "sin"]) ?? legacy?.photo,
    sale: choice(params.oferta, ["si", "no"]) ?? legacy?.sale,
    soldOut: choice(params.agotado, ["si", "no"]) ?? legacy?.soldOut,
    review: params.revisar === "si" || legacy?.review ? true : undefined,
    novelty: params.novedades === "si" || legacy?.novelty ? true : undefined,
  };
  return {
    q: searchFrom(params.q),
    ...(unlisted ? NOT_NARROWED : narrowing),
    unlisted,
    page: pageFrom(params.pagina),
    pageSize: pageSizeFrom(params["por-pagina"], savedPageSize),
    preferredPageSize: pageSizeFrom(undefined, savedPageSize),
    order: orderFrom(params.orden),
  };
}

const choice = <T extends string>(
  value: string | string[] | undefined,
  allowed: readonly T[],
) => allowed.find((candidate) => candidate === value);

export type Narrowing = Pick<
  CatalogQuery,
  "category" | "photo" | "sale" | "soldOut" | "review" | "novelty"
>;

const NOT_NARROWED: Narrowing = {
  category: undefined,
  photo: undefined,
  sale: undefined,
  soldOut: undefined,
  review: undefined,
  novelty: undefined,
};

const LEGACY_FILTERS: Record<string, Narrowing | undefined> = {
  "sin-foto": { photo: "sin" },
  revisar: { review: true },
  agotados: { soldOut: "si" },
  novedades: { novelty: true },
  oferta: { sale: "si" },
  "sin-categoria": { category: NO_CATEGORY },
};

// The quick filters with a count: each one is a condition the table's filters can also set, so the pill and the header
// always agree. Visibles and No listados are the view, not a condition. A new one is one entry here plus its case in
// the data layer's narrowing.
export const PILLS = [
  { id: "sin-foto", label: "Sin foto", narrows: { photo: "sin" } },
  { id: "revisar", label: "Para revisar", narrows: { review: true } },
  { id: "novedades", label: "Novedades", narrows: { novelty: true } },
  { id: "oferta", label: "En oferta", narrows: { sale: "si" } },
  {
    id: "sin-categoria",
    label: "Sin categoría",
    narrows: { category: NO_CATEGORY },
  },
] as const satisfies readonly {
  id: string;
  label: string;
  narrows: Narrowing;
}[];

export type Pill = (typeof PILLS)[number];

// Visibles: the view of what the site shows with no filter at all. Only the order and the page size stay.
export const visibleQuery = (query: CatalogQuery): CatalogQuery => ({
  ...query,
  ...NOT_NARROWED,
  q: undefined,
  unlisted: false,
  page: 1,
});

export const isVisibleView = (query: CatalogQuery) =>
  catalogHref(visibleQuery(query)) === catalogHref({ ...query, page: 1 });

// A pill is on exactly when its condition is set in the address.
export const pillIsActive = (query: CatalogQuery, pill: Pill) =>
  Object.entries(pill.narrows).every(
    ([key, value]) => query[key as keyof Narrowing] === value,
  );

// What a pill's link does to the view: it adds the pill's condition to the current ones, or takes it away when it is on.
export function pillQuery(query: CatalogQuery, pill: Pill): CatalogQuery {
  const active = pillIsActive(query, pill);
  const changes = Object.fromEntries(
    Object.entries(pill.narrows).map(([key, value]) => [
      key,
      active ? undefined : value,
    ]),
  );
  return { ...query, ...changes, unlisted: false, page: 1 };
}

// "?orden=price" sorts ascending and "?orden=-price" descending; any other value is the default order.
function orderFrom(
  value: string | string[] | undefined,
): CatalogOrder | undefined {
  if (typeof value !== "string") return undefined;
  const descending = value.startsWith("-");
  const column = ORDER_COLUMNS.find(
    (candidate) => candidate === value.slice(descending ? 1 : 0),
  );
  return column && { column, descending };
}

// The product that is open in the side panel, if the URL names one.
export function productFrom(params: SearchParams): string | undefined {
  const code = params.producto;
  return typeof code === "string" && code.trim() ? code.trim() : undefined;
}

// Defaults stay out of the URL, so the plain table and its first page are one address. Past the first page the size
// always goes in: it decides which rows the page holds, and the saved size can change before a reload or a shared link.
export function catalogHref(query: CatalogQuery, product?: string) {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.category) params.set("categoria", query.category);
  if (query.photo) params.set("foto", query.photo);
  if (query.sale) params.set("oferta", query.sale);
  if (query.soldOut) params.set("agotado", query.soldOut);
  if (query.review) params.set("revisar", "si");
  if (query.novelty) params.set("novedades", "si");
  if (query.unlisted) params.set("estado", "no-listados");
  if (query.order) {
    params.set(
      "orden",
      `${query.order.descending ? "-" : ""}${query.order.column}`,
    );
  }
  if (query.page > 1 || query.pageSize !== query.preferredPageSize) {
    params.set("por-pagina", String(query.pageSize));
  }
  if (query.page > 1) params.set("pagina", String(query.page));
  if (product) params.set("producto", product);
  const text = params.toString();
  return text ? `/admin/catalogo?${text}` : "/admin/catalogo";
}
