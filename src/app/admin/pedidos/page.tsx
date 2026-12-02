import type { Metadata } from "next";
import { Suspense } from "react";

import { AdminGate } from "../AdminGate";
import { OrdersPanelSkeleton } from "../AdminSkeletons";
import { OrdersPanel } from "./OrdersPanel";

export const metadata: Metadata = { robots: { index: false } };

// Not async: the session and the URL are read inside the boundary, so the shell still prerenders.
export default function AdminOrdersPage({
  searchParams,
}: PageProps<"/admin/pedidos">) {
  return (
    <Suspense fallback={<OrdersPanelSkeleton />}>
      <AdminGate>
        <OrdersPanel searchParams={searchParams} />
      </AdminGate>
    </Suspense>
  );
}
