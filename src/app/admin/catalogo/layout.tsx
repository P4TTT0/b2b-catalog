import { Suspense, type ReactNode } from "react";

import { AdminGate } from "../AdminGate";
import { CatalogShellSkeleton } from "../AdminSkeletons";
import { CatalogHeader } from "./CatalogHeader";
import { CatalogBody, CatalogLoadingProvider } from "./CatalogLoading";
import { getCatalogTabCounts } from "./catalogTabCounts";
import { Ventas32StatusLoader } from "./Ventas32Status";

// The tabs show counts that the title does not wait for.
async function CatalogHeaderWithCounts() {
  return (
    <CatalogHeader
      counts={await getCatalogTabCounts()}
      status={
        <Suspense fallback={null}>
          <Ventas32StatusLoader />
        </Suspense>
      }
    />
  );
}

// The title and the tabs of the catalog stay put while its views change, so a tab click only swaps what is under them.
// The panel of each view sits right under the tabs: the active tab opens into it. Not async: the session is read inside
// the boundary, so the shell still prerenders. Each view checks the admin on its own, because a navigation between
// views does not render this layout again.
export default function CatalogLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<CatalogShellSkeleton />}>
      <AdminGate>
        <CatalogLoadingProvider>
          <div className="flex flex-col">
            <Suspense fallback={<CatalogHeader />}>
              <CatalogHeaderWithCounts />
            </Suspense>
            <CatalogBody>{children}</CatalogBody>
          </div>
        </CatalogLoadingProvider>
      </AdminGate>
    </Suspense>
  );
}
