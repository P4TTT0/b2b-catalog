"use client";

import type { CategoryNode } from "./categories";
import { FilterGroups } from "./FilterGroups";
import { hasFilters, NO_FILTERS } from "./listingQuery";
import { ListingLink, useListingNavigation } from "./ListingNavigation";

// The desktop filters: every option but the switches is a link, so the URL says what is on screen, and a click shows
// as applied at once. It sticks below the header and scrolls inside when it is taller than the screen.
export function FilterPanel({ categories }: { categories: CategoryNode[] }) {
  const { query } = useListingNavigation();
  return (
    <aside
      aria-label="Filtros"
      className="sticky top-[calc(6.5rem+var(--notice-height,0px))] hidden max-h-[calc(100dvh-8rem-var(--notice-height,0px))] flex-col rounded-lg border-2 bg-paper shadow-hard lg:flex"
    >
      <div className="flex items-center justify-between px-5 pt-4 pb-3">
        <h2 className="text-xl font-bold text-navy">Filtrar</h2>
        {hasFilters(query) && (
          <ListingLink
            changes={NO_FILTERS}
            className="font-bold text-navy transition-colors hover:text-blue focus-ring"
          >
            Limpiar
          </ListingLink>
        )}
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-4 px-5 pb-5">
        <FilterGroups categories={categories} filters={query} fitCategories />
      </div>
    </aside>
  );
}
