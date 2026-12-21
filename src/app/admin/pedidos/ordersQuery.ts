import { pageFrom } from "@/catalog/listingQuery";
import { clientSearch } from "@/orders/clientSearch";
import {
  orderFrom,
  pagingFrom,
  setTableParams,
  type TableOrder,
} from "@/ui/tableQuery";

// The id of the orders table: its cookies and saved widths are named after it.
export const ORDERS_TABLE_ID = "orders";

// The columns the server can sort by; they are the ids of the table's columns.
const ORDER_COLUMNS = ["date", "total"] as const;

export type OrdersOrder = TableOrder<(typeof ORDER_COLUMNS)[number]>;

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
    ...pagingFrom(pageFrom(params.pagina), params["por-pagina"], savedPageSize),
    order: orderFrom(params.orden, ORDER_COLUMNS),
  };
}

export function ordersHref(query: OrdersQuery) {
  const params = new URLSearchParams();
  if (query.client) params.set("cliente", query.client);
  setTableParams(params, query);
  const text = params.toString();
  return text ? `/admin/pedidos?${text}` : "/admin/pedidos";
}
