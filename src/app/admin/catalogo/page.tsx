import type { Metadata } from "next";
import { Suspense } from "react";

import { RequireAdmin } from "../RequireAdmin";
import { CatalogSkeleton } from "../AdminSkeletons";
import { CatalogPanel } from "./CatalogPanel";

export const metadata: Metadata = { robots: { index: false } };

// Not async: the URL is read inside the boundary, so the shell still prerenders.
export default function AdminCatalogPage({
  searchParams,
}: PageProps<"/admin/catalogo">) {
  return (
    <Suspense fallback={<CatalogSkeleton />}>
      <RequireAdmin>
        <CatalogPanel searchParams={searchParams} />
      </RequireAdmin>
    </Suspense>
  );
}
