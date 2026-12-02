import { Suspense, type ReactNode } from "react";

import { CategoryListingSkeleton } from "@/catalog/CategoryListing";

// The boundary lives here, above both pages, and not inside each: a navigation between categories (a different [slug])
// remounts a boundary inside the page, which brings the skeleton back. Here it stays mounted, so the listing keeps the
// previous results on screen while the next ones load, and the skeleton shows only on the first load.
export default function CategoriasLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense
      fallback={<CategoryListingSkeleton label="Cargando el catálogo…" />}
    >
      {children}
    </Suspense>
  );
}
