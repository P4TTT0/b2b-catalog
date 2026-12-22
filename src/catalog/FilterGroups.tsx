import type { CategoryNode } from "./categories";
import { CategoryOptions } from "./CategoryOptions";
import { FilterSection } from "./FilterSection";
import type { ListingChanges, ListingFilters } from "./listingQuery";
import { useListingNavigation } from "./ListingNavigation";
import { Switch } from "./Switch";

// "Categoría" and "Mostrar", the same on the desktop panel and in the phone sheet; only what an option does differs:
// with onSelect (the sheet's draft) it reports the change, without it (the panel) it applies it to the listing.
// fitCategories: in a height-capped parent (the sticky panel) only the category list scrolls, so "Mostrar" stays in view.
export function FilterGroups({
  categories,
  filters,
  onSelect,
  fitCategories = false,
}: {
  categories: CategoryNode[];
  filters: ListingFilters;
  onSelect?: (changes: ListingChanges) => void;
  fitCategories?: boolean;
}) {
  const { go } = useListingNavigation();
  const select = onSelect ?? go;

  return (
    <>
      <FilterSection
        title="Categoría"
        className={fitCategories ? "min-h-0 flex-1" : ""}
      >
        {fitCategories ? (
          // The padding keeps focus rings and the icons' hard shadows clear of the scroll clipping.
          <div className="-m-1 min-h-0 overflow-y-auto overscroll-contain p-1 [scrollbar-color:var(--color-line)_transparent] [scrollbar-width:thin]">
            <CategoryOptions
              categories={categories}
              slug={filters.slug}
              onSelect={onSelect}
            />
          </div>
        ) : (
          <CategoryOptions
            categories={categories}
            slug={filters.slug}
            onSelect={onSelect}
          />
        )}
      </FilterSection>
      <FilterSection title="Mostrar">
        <Switch
          kind="oferta"
          checked={filters.offers}
          onChange={() => select({ offers: !filters.offers })}
        />
        <Switch
          kind="nuevo"
          checked={filters.news}
          onChange={() => select({ news: !filters.news })}
        />
      </FilterSection>
    </>
  );
}
