"use client";

import { useRouter } from "next/navigation";
import { useCallback, useOptimistic } from "react";

import { searchFrom } from "@/catalog/search";
import { SearchField } from "@/ui/SearchField";

import type { CatalogPage } from "./adminProducts";
import { CategoryFilter } from "./CategoryPicker";
import { useCatalogLoading } from "./CatalogLoading";
import { catalogHref, type CatalogQuery } from "./catalogQuery";

// The text of the search the URL carries: "" when it has no word to search.
const normalizeSearch = (typed: string) => searchFrom(typed) ?? "";

// The search and the category apply on their own: the search a moment after the last key, the category at once. Both
// live in the URL, so a reload and the back button keep them; the page starts over and the open product closes. The
// current rows stay on screen while the new ones load.
export function CatalogToolbar({
  query,
  categories,
}: {
  query: CatalogQuery;
  categories: CatalogPage["categories"];
}) {
  const router = useRouter();
  const { pending, start } = useCatalogLoading();
  // The filter shows the choice at once, while the URL catches up.
  const [category, setCategory] = useOptimistic(query.category);

  const go = useCallback(
    (changes: Partial<CatalogQuery>) =>
      router.replace(catalogHref({ ...query, ...changes, page: 1 }), {
        scroll: false,
      }),
    [query, router],
  );

  const search = useCallback(
    (q: string) => start(() => go({ q: q || undefined })),
    [go, start],
  );

  return (
    <div role="search" className="flex flex-wrap gap-3">
      <SearchField
        id="catalog-search"
        label="Buscar por código o nombre"
        value={query.q ?? ""}
        normalize={normalizeSearch}
        onSearch={search}
        pending={pending}
      />
      {!query.unlisted && (
        <CategoryFilter
          label="Categoría"
          categories={categories}
          value={category ?? ""}
          onChange={(value) => {
            const chosen = value || undefined;
            start(() => {
              setCategory(chosen);
              go({ category: chosen });
            });
          }}
          className="flex-1 basis-60 sm:max-w-xs"
        />
      )}
    </div>
  );
}
