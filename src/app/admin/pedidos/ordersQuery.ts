import { pageFrom } from "@/catalog/listingQuery";
import { clientSearch } from "@/orders/clientSearch";
import { pageSizeFrom } from "@/ui/pageSize";

// The id of the orders table: its cookies and saved widths are named after it.
export const ORDERS_TABLE_ID = "orders";

// The columns the server can sort by; they are the ids of the table's columns.
const ORDER_COLUMNS = ["date", "total"] as const;

export type OrdersOrder = {
  column: (typeof ORDER_COLUMNS)[number];
  descending: boolean;
};

// What the admin's orders table shows. All of it lives in the URL, so a reload and the back button keep the view.
export type OrdersQuery = {
  client: string;
  page: number;
  pageSize: number;
  // The size the user has saved (or the default): the one a link to the first page may leave out of the address.
  preferredPageSize: number;
  // Without it the newest orders come first.
  order?: OrdersOrder;
};

type SearchParams = Record<string, string | string[] | undefined>;

// `savedPageSize` is the cookie that remembers the rows per page; ?por-pagina= wins over it.
export function ordersQueryFrom(
  params: SearchParams,
  savedPageSize?: string,
): OrdersQuery {
  return {
    client:
      typeof params.cliente === "string" ? clientSearch(params.cliente) : "",
    page: pageFrom(params.pagina),
    pageSize: pageSizeFrom(params["por-pagina"], savedPageSize),
    preferredPageSize: pageSizeFrom(undefined, savedPageSize),
    order: orderFrom(params.orden),
  };
}

// "?orden=date" sorts ascending and "?orden=-date" descending; any other value is the default order.
function orderFrom(
  value: string | string[] | undefined,
): OrdersOrder | undefined {
  if (typeof value !== "string") return undefined;
  const descending = value.startsWith("-");
  const column = ORDER_COLUMNS.find(
    (candidate) => candidate === value.slice(descending ? 1 : 0),
  );
  return column && { column, descending };
}

// Defaults stay out of the URL. Past the first page the size always goes in: it decides which rows the page holds,
// and the saved size can change before a reload or a shared link.
export function ordersHref(query: OrdersQuery) {
  const params = new URLSearchParams();
  if (query.client) params.set("cliente", query.client);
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
  const text = params.toString();
  return text ? `/admin/pedidos?${text}` : "/admin/pedidos";
}
