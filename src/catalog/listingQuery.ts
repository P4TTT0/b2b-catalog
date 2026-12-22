import { searchFrom } from "./search";

const PRICE_SORTS = ["menor-precio", "mayor-precio"] as const;
const OPEN_SORTS = ["relevantes", "nuevos", "nombre"] as const;

export type ListingSort = (typeof OPEN_SORTS | typeof PRICE_SORTS)[number];

// The category, the search, the switches, the order and the page of a catalog listing. Everything but the category
// lives in the URL.
export type ListingQuery = {
  slug?: string;
  q?: string;
  sort: ListingSort;
  offers: boolean;
  news: boolean;
  page: number;
};

// What narrows a listing: the category, the search and the two switches. Everything else (order, page) only arranges it.
export type ListingFilters = Pick<
  ListingQuery,
  "slug" | "q" | "offers" | "news"
>;

// A change to a listing. null removes the category or the search: undefined would not do, because a server component
// passes changes to a client one and an undefined value is lost on the way, so the old value would stay.
export type ListingChanges = Partial<Omit<ListingQuery, "slug" | "q">> & {
  slug?: string | null;
  q?: string | null;
};

// A key left out keeps its value; null (or undefined, within the client) removes it.
export function applyChanges(
  query: ListingQuery,
  changes: ListingChanges,
): ListingQuery {
  const next = { ...query, ...changes };
  return { ...next, slug: next.slug ?? undefined, q: next.q ?? undefined };
}

// Clearing the filters keeps the search: the filters narrow what was searched.
export const NO_FILTERS = {
  slug: null,
  offers: false,
  news: false,
} satisfies ListingChanges;

export const activeFilterCount = ({ slug, offers, news }: ListingFilters) =>
  (slug ? 1 : 0) + Number(offers) + Number(news);

export const hasFilters = (filters: ListingFilters) =>
  activeFilterCount(filters) > 0;

// Equal keys, equal products.
export const filtersKey = ({ slug, q, offers, news }: ListingFilters) =>
  `${slug ?? ""}|${q ?? ""}|${offers}|${news}`;

const sortLabels: Record<ListingSort, string> = {
  relevantes: "Más relevantes",
  nuevos: "Más nuevos",
  nombre: "Nombre, de la A a la Z",
  "menor-precio": "Menor precio",
  "mayor-precio": "Mayor precio",
};

// The price orders exist only for those who see prices: for everyone else they are neither offered nor accepted.
export function sortOptions(canSeePrices: boolean) {
  const sorts: readonly ListingSort[] = canSeePrices
    ? [...OPEN_SORTS, ...PRICE_SORTS]
    : OPEN_SORTS;
  return sorts.map((value) => ({ value, label: sortLabels[value] }));
}

// The ?orden= value; anything else, or a price order for someone who cannot see prices, is the default, "relevantes".
export function sortFrom(orden: unknown, canSeePrices: boolean): ListingSort {
  return (
    sortOptions(canSeePrices).find((option) => option.value === orden)?.value ??
    "relevantes"
  );
}

type SearchParams = Record<string, string | string[] | undefined>;

export function listingFrom(
  query: SearchParams,
  canSeePrices: boolean,
): Omit<ListingQuery, "slug"> {
  return {
    q: searchFrom(query.q),
    sort: sortFrom(query.orden, canSeePrices),
    offers: query.ofertas === "1",
    news: query.novedades === "1",
    page: pageFrom(query.pagina),
  };
}

// The page a URL asks for (?pagina=). Not finite (?pagina=Infinity, abc) is the first page: it would otherwise reach
// the database as an offset.
export function pageFrom(value: unknown) {
  const page = Math.floor(Number(value));
  return Number.isFinite(page) && page > 1 ? page : 1;
}

// Defaults stay out of the URL, so the plain category link and its first page are one address.
export function listingHref({
  slug,
  q,
  sort,
  offers,
  news,
  page,
}: ListingQuery) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (sort !== "relevantes") params.set("orden", sort);
  if (offers) params.set("ofertas", "1");
  if (news) params.set("novedades", "1");
  if (page > 1) params.set("pagina", String(page));
  const query = params.toString();
  const path = slug ? `/categorias/${slug}` : "/categorias";
  return query ? `${path}?${query}` : path;
}

// The whole catalog with one switch on: where "Novedades" and "Ofertas" lead from the home page and the footer.
const ALL: ListingQuery = {
  sort: "relevantes",
  offers: false,
  news: false,
  page: 1,
};
export const NEWS_HREF = listingHref({ ...ALL, news: true });
export const OFFERS_HREF = listingHref({ ...ALL, offers: true });
