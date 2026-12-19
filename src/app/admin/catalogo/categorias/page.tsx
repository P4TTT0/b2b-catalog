import type { Metadata } from "next";
import { Suspense } from "react";

import { CategoriesSkeleton } from "../../AdminSkeletons";
import { RequireAdmin } from "../../RequireAdmin";
import { CategoriesPanel } from "./CategoriesPanel";

export const metadata: Metadata = { robots: { index: false } };

// Not async: the data is read inside the boundary, so the shell still prerenders.
export default function AdminCategoriesPage() {
  return (
    <Suspense fallback={<CategoriesSkeleton />}>
      <RequireAdmin>
        <CategoriesPanel />
      </RequireAdmin>
    </Suspense>
  );
}
