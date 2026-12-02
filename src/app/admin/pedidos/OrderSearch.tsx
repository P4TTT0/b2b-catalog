"use client";

import { useRouter } from "next/navigation";
import { useCallback, useTransition } from "react";

import { clientSearch } from "@/orders/clientSearch";
import { SearchField } from "@/ui/SearchField";

// The search by client lives in the URL (?cliente=), so it survives a reload; a new search starts at page 1.
export function OrderSearch({ value }: { value: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const search = useCallback(
    (client: string) =>
      start(() =>
        router.replace(
          client
            ? `/admin/pedidos?${new URLSearchParams({ cliente: client })}`
            : "/admin/pedidos",
          { scroll: false },
        ),
      ),
    [router],
  );

  return (
    <div role="search" className="flex">
      <SearchField
        id="order-client"
        label="Buscar por cliente"
        value={value}
        normalize={clientSearch}
        onSearch={search}
        pending={pending}
      />
    </div>
  );
}
