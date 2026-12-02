import type { Metadata } from "next";
import { Suspense } from "react";

import { AdminGate } from "./AdminGate";
import { ClientsPanelSkeleton } from "./AdminSkeletons";
import { ClientsPanel } from "./ClientsPanel";

export const metadata: Metadata = { robots: { index: false } };

// Not async: the session and the URL are read inside the boundary, so the shell still prerenders.
export default function AdminPage({ searchParams }: PageProps<"/admin">) {
  return (
    <Suspense fallback={<ClientsPanelSkeleton />}>
      <AdminGate>
        <ClientsPanel searchParams={searchParams} />
      </AdminGate>
    </Suspense>
  );
}
