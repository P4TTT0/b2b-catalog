"use client";

import { useRouter } from "next/navigation";
import { useCallback, useTransition } from "react";

import { clientSearch } from "@/orders/clientSearch";
import { SearchField } from "@/ui/SearchField";

import { ordersHref, type OrdersQuery } from "./ordersQuery";

// The search by client lives in the URL (?cliente=), so it survives a reload; a new search starts at page 1 and keeps
// the sort and the page size.
export function OrderSearch({ query }: { query: OrdersQuery }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const search = useCallback(
    (client: string) =>
      start(() =>
        router.replace(ordersHref({ ...query, client, page: 1 }), {
          scroll: false,
        }),
      ),
    [router, query],
  );

  return (
    <div role="search" className="flex">
      <SearchField
        id="order-client"
        label="Buscar por cliente"
        value={query.client}
        normalize={clientSearch}
        onSearch={search}
        pending={pending}
      />
    </div>
  );
}
