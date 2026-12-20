import { createSessionClient } from "@/auth/sessionClient";
import { getViewer } from "@/auth/viewer";
import { argentinaStartOfToday } from "@/catalog/argentinaToday";
import { getPendingCount } from "@/app/admin/adminClients";
import { getCatalogTabCounts } from "@/app/admin/catalogo/catalogTabCounts";
import { getCart } from "@/orders/cart";
import { getOrderList, type OrderSummary } from "@/orders/sentOrders";
import { cartTotals } from "@/orders/totals";
import { getSiteSettings } from "@/settings/siteSettings";

export type ClientSummary = {
  kind: "client";
  // Lines, as the header badge counts them.
  cart: { products: number; net: number; total: number };
  // 0 when the admin does not require the minimum from this client.
  minOrderNet: number;
  lastOrder: OrderSummary | null;
};

export type AdminSummary = {
  kind: "admin";
  pendingClients: number;
  ordersToday: number;
  lastOrderAt: string | null;
  // Listed products without a category: the site hides them.
  unfiled: number;
  minOrderNet: number;
};

// Server only. What the account panel shows, read with the viewer's session (RLS) each time it opens. Null for anyone
// who sees no prices: a guest, or a client not approved.
export async function getAccountSummary(): Promise<
  ClientSummary | AdminSummary | null
> {
  const viewer = await getViewer();
  if (viewer.kind === "admin") return getAdminSummary();
  if (viewer.kind === "user" && viewer.client?.status === "approved") {
    return getClientSummary(viewer.client.minimumRequired);
  }
  return null;
}

async function getClientSummary(
  minimumRequired: boolean,
): Promise<ClientSummary> {
  const [lines, orders, settings] = await Promise.all([
    getCart(),
    getOrderList({ page: 1 }),
    getSiteSettings(),
  ]);
  const { net, total } = cartTotals(lines);
  return {
    kind: "client",
    cart: { products: lines.length, net, total },
    minOrderNet: minimumRequired ? settings.minOrderNet : 0,
    lastOrder: orders.orders[0] ?? null,
  };
}

async function getAdminSummary(): Promise<AdminSummary> {
  const [pendingClients, counts, orders, settings] = await Promise.all([
    getPendingCount(),
    getCatalogTabCounts(),
    getRecentOrders(),
    getSiteSettings(),
  ]);
  return {
    kind: "admin",
    pendingClients,
    unfiled: counts.unfiled,
    ...orders,
    minOrderNet: settings.minOrderNet,
  };
}

// Today is the Argentine calendar day.
async function getRecentOrders() {
  const supabase = await createSessionClient();
  const startOfToday = argentinaStartOfToday();
  const [today, latest] = await Promise.all([
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .gte("created_at", startOfToday.toISOString()),
    supabase
      .from("orders")
      .select("created_at")
      .order("created_at", { ascending: false })
      .limit(1),
  ]);
  if (today.error) throw today.error;
  if (latest.error) throw latest.error;
  return {
    ordersToday: today.count ?? 0,
    lastOrderAt: latest.data[0]?.created_at ?? null,
  };
}
