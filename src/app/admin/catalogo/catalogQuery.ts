import { pageFrom } from "@/catalog/listingQuery";
import { searchFrom } from "@/catalog/search";

export const FILTERS = [
  "sin-foto",
  "revisar",
  "agotados",
  "novedades",
  "oferta",
  "sin-categoria",
] as const;

export type CatalogFilter = (typeof FILTERS)[number];

// What the admin's product table shows. All of it lives in the URL, so a reload and the back button keep the view.
export type CatalogQuery = {
  q?: string;
  // A category slug; whether it exists is the data layer's business.
  category?: string;
  filter?: CatalogFilter;
  // The products Ventas 32 does not list: read only, and never mixed with the other filters.
  unlisted: boolean;
  page: number;
};

type SearchParams = Record<string, string | string[] | undefined>;

export function catalogQueryFrom(params: SearchParams): CatalogQuery {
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
  };
}

// The product that is open in the side panel, if the URL names one.
export function productFrom(params: SearchParams): string | undefined {
  const code = params.producto;
  return typeof code === "string" && code.trim() ? code.trim() : undefined;
}

// Defaults stay out of the URL, so the plain table and its first page are one address.
export function catalogHref(query: CatalogQuery, product?: string) {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.category) params.set("categoria", query.category);
  if (query.filter) params.set("filtro", query.filter);
  if (query.unlisted) params.set("estado", "no-listados");
  if (query.page > 1) params.set("pagina", String(query.page));
  if (product) params.set("producto", product);
  const text = params.toString();
  return text ? `/admin/catalogo?${text}` : "/admin/catalogo";
}
