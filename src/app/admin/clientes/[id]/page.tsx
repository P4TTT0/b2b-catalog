import { Suspense } from "react";

import { AdminGate } from "../../AdminGate";
import { ClientDetailSkeleton } from "../../AdminSkeletons";
import { ClientDetailView } from "../../ClientDetailView";

// Not async: the session and the id are read inside the boundary, so the shell still prerenders.
export default function ClientDetailPage({
  params,
}: PageProps<"/admin/clientes/[id]">) {
  return (
    <Suspense fallback={<ClientDetailSkeleton />}>
      <AdminGate>
        <ClientDetailView params={params} />
      </AdminGate>
    </Suspense>
  );
}
