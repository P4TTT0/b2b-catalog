import { X } from "lucide-react";

import type { CategoryNode, Subcategory } from "./categories";
import { hasFilters, NO_FILTERS, type ListingFilters } from "./listingQuery";
import { ListingLink } from "./ListingNavigation";

// One chip per active filter and one for the search, each removing its own, and "Limpiar filtros", which keeps the
// search. Removing the category goes back to the whole catalog; removing the subcategory, to its parent. On a phone
// the row scrolls sideways.
export function ActiveFilters({
  filters,
  category,
  subcategory,
}: {
  filters: ListingFilters;
  category?: CategoryNode;
  subcategory?: Subcategory;
}) {
  const filtered = hasFilters(filters);
  if (!filtered && !filters.q) return null;

  const chips = [
    filters.q && {
      label: `“${filters.q}”`,
      name: `Quitar búsqueda ${filters.q}`,
      changes: { q: undefined },
    },
    category && {
      label: category.name,
      name: `Quitar filtro ${category.name}`,
      changes: { slug: undefined },
    },
    subcategory && {
      label: subcategory.name,
      name: `Quitar filtro ${subcategory.name}`,
      changes: { slug: category?.slug },
    },
    filters.offers && {
      label: "Ofertas",
      name: "Quitar filtro Ofertas",
      changes: { offers: false },
    },
    filters.news && {
      label: "Novedades",
      name: "Quitar filtro Novedades",
      changes: { news: false },
    },
  ].filter((chip) => !!chip);

  return (
    <div className="-mx-(--page-gutter) min-w-0 flex-1 overflow-x-auto px-(--page-gutter) [scrollbar-width:none] lg:mx-0 lg:overflow-visible lg:px-0">
      <ul className="flex w-max items-center gap-2 py-1 pr-(--page-gutter) lg:w-auto lg:flex-wrap lg:pr-0">
        {chips.map((chip) => (
          <li key={chip.name} className="flex-none">
            <ListingLink
              changes={chip.changes}
              aria-label={chip.name}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border-2 bg-white pr-2.5 pl-3.5 font-bold whitespace-nowrap text-navy transition-colors hover:border-blue hover:text-blue focus-ring"
            >
              {chip.label}
              <X aria-hidden="true" className="size-4" />
            </ListingLink>
          </li>
        ))}
        {filtered && (
          <li className="flex-none">
            <ListingLink
              changes={NO_FILTERS}
              className="inline-flex min-h-10 items-center px-2 font-bold whitespace-nowrap text-navy transition-colors hover:text-blue focus-ring"
            >
              Limpiar filtros
            </ListingLink>
          </li>
        )}
      </ul>
    </div>
  );
}
