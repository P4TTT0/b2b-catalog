import { io } from "next/cache";

import { createSessionClient } from "@/auth/sessionClient";

import { clientSearch } from "./clientSearch";
import { cartTotals } from "./totals";

export const ORDERS_PAGE_SIZE = 20;

export type OrderSummary = {
  id: string;
  sentAt: string;
  client: { storeName: string; businessName: string };
  // Lines, as the cart counts its products.
  products: number;
  // With IVA, computed from the copied lines like the order's own page.
  total: number;
};

export type OrderListPage = {
  orders: OrderSummary[];
  total: number;
  pages: number;
};

type OrderSummaryRow = {
  id: string;
  created_at: string;
  client: { store_name: string; business_name: string };
  order_items: { quantity: number; unit_price: number }[];
};

// Server only. One query for both lists: RLS returns a client their own orders and the admin every order, so the
// caller decides which list it is by who is signed in, never by a parameter. Newest first unless `order` says otherwise.
// `client` narrows to the clients whose trade or legal name contains it (the admin's search).
export async function getOrderList({
  page,
  pageSize = ORDERS_PAGE_SIZE,
  client,
  order,
}: {
  page: number;
  pageSize?: number;
  client?: string;
  // The admin's sort. The total is the net one (`net_total`): IVA is flat, so it sorts the same.
  order?: { column: "date" | "total"; descending: boolean };
}): Promise<OrderListPage> {
  await io();
  const supabase = await createSessionClient();
  const from = (page - 1) * pageSize;
  let query = supabase
    .from("orders")
    .select(
      "id, created_at, client:clients!inner(store_name, business_name), order_items(quantity, unit_price)",
      { count: "exact" },
    );
  const search = client ? clientSearch(client) : "";
  if (search) {
    query = query.or(
      `store_name.ilike.*${search}*,business_name.ilike.*${search}*`,
      { referencedTable: "clients" },
    );
  }
  const { data, count, error } = await (
    order?.column === "total"
      ? query.order("net_total", { ascending: !order.descending })
      : query
  )
    .order("created_at", { ascending: order ? !order.descending : false })
    // Ties keep a stable order, so an order never shows on two pages.
    .order("id")
    .range(from, from + pageSize - 1)
    .overrideTypes<OrderSummaryRow[], { merge: false }>();
  // A page past the last one: PostgREST answers with an error instead of an empty list.
  if (error?.code === "PGRST103")
    return { orders: [], total: count ?? 0, pages: 0 };
  if (error) throw error;

  const total = count ?? 0;
  return {
    orders: data.map((row) => ({
      id: row.id,
      sentAt: row.created_at,
      client: {
        storeName: row.client.store_name,
        businessName: row.client.business_name,
      },
      products: row.order_items.length,
      total: cartTotals(
        row.order_items.map((item) => ({
          quantity: item.quantity,
          unitPrice: item.unit_price,
        })),
      ).total,
    })),
    total,
    pages: Math.ceil(total / pageSize),
  };
}
