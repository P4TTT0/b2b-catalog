import { pageFrom } from "@/catalog/listingQuery";
import { orderFrom, pagingFrom, setTableParams } from "@/ui/tableQuery";
import type { TableOrder } from "@/ui/tableQuery";

import type { ListedClient, ListStatus } from "./adminClients";

// The id of the clients' table: its cookie and saved widths are named after it.
export const CLIENTS_TABLE_ID = "clients";

// The columns the server can sort by; they are the ids of the table's columns.
const ORDER_COLUMNS = ["storeName", "city"] as const;

export type ClientsOrder = TableOrder<(typeof ORDER_COLUMNS)[number]>;

// What the admin's client list shows. All of it lives in the URL, so a reload and the back button keep the view.
export type ClientsQuery = {
  status: ListStatus;
  page: number;
  pageSize: number;
  // The size the user has saved (or the default): the one a link to the first page may leave out of the address.
  preferredPageSize: number;
  // Without it the list is ordered by name.
  order?: ClientsOrder;
};

type SearchParams = Record<string, string | string[] | undefined>;

// `savedPageSize` is the cookie that remembers the rows per page; ?por-pagina= wins over it.
export function clientsQueryFrom(
  params: SearchParams,
  savedPageSize?: string,
): ClientsQuery {
  return {
    status: params.estado === "bloqueados" ? "blocked" : "approved",
    ...pagingFrom(pageFrom(params.pagina), params["por-pagina"], savedPageSize),
    order: orderFrom(params.orden, ORDER_COLUMNS),
  };
}

// Defaults stay out of the URL.
export function clientsHref(query: ClientsQuery) {
  const params = new URLSearchParams();
  if (query.status === "blocked") params.set("estado", "bloqueados");
  setTableParams(params, query);
  const text = params.toString();
  return text ? `/admin?${text}` : "/admin";
}

// The one place the list is sorted: by the chosen column (Spanish order, numbers inside text), ties by name. Then it
// cuts the page; a page past the last one shows the last.
export function clientsPage(clients: ListedClient[], query: ClientsQuery) {
  const { column, descending } = query.order ?? {
    column: "storeName",
    descending: false,
  };
  const compare = (a: string, b: string) =>
    a.localeCompare(b, "es", { numeric: true });
  const sorted = [...clients].sort(
    (a, b) =>
      compare(a[column], b[column]) * (descending ? -1 : 1) ||
      compare(a.storeName, b.storeName),
  );
  const pages = Math.max(1, Math.ceil(sorted.length / query.pageSize));
  const page = Math.min(query.page, pages);
  const start = (page - 1) * query.pageSize;
  return {
    rows: sorted.slice(start, start + query.pageSize),
    total: sorted.length,
    page,
    pages,
  };
}
