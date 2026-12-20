import { pageFrom } from "@/catalog/listingQuery";
import { searchFrom } from "@/catalog/search";
import { pageSizeFrom } from "@/ui/pageSize";

export const FILTERS = [
  "sin-foto",
  "revisar",
  "agotados",
  "novedades",
  "oferta",
  "sin-categoria",
] as const;

export type CatalogFilter = (typeof FILTERS)[number];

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
  // A category slug; whether it exists is the data layer's business.
  category?: string;
  filter?: CatalogFilter;
  // The products Ventas 32 does not list: read only, and never mixed with the other filters.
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
  const category =
    typeof params.categoria === "string" &&
    /^[a-z0-9-]{1,100}$/.test(params.categoria)
      ? params.categoria
      : undefined;
  return {
    q: searchFrom(params.q),
    category: unlisted ? undefined : category,
    filter: unlisted ? undefined : FILTERS.find((f) => f === params.filtro),
    unlisted,
    page: pageFrom(params.pagina),
    pageSize: pageSizeFrom(params["por-pagina"], savedPageSize),
    preferredPageSize: pageSizeFrom(undefined, savedPageSize),
    order: orderFrom(params.orden),
  };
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
  if (query.filter) params.set("filtro", query.filter);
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
