import { LayoutGrid, Search } from "lucide-react";
import Link from "next/link";
import { createElement } from "react";

import { buttonClasses } from "@/ui/Button";
import { Bone, LoadingStatus, TextBone } from "@/ui/Skeleton";

import { ActiveFilters } from "./ActiveFilters";
import { Breadcrumb } from "./Breadcrumb";
import type { CategoryNode, Subcategory } from "./categories";
import { accentStyle, categoryIcon } from "./categoryStyle";
import { FilterPanel } from "./FilterPanel";
import { FilterSheet } from "./FilterSheet";
import { NO_FILTERS, type ListingQuery } from "./listingQuery";
import {
  ListingLink,
  ListingPageLink,
  ListingResults,
} from "./ListingNavigation";
import { Pagination } from "./Pagination";
import { ProductCard, ProductCardSkeleton } from "./ProductCard";
import type { Product } from "./product";
import { CATEGORY_PAGE_SIZE } from "./products";
import { SortSelect } from "./SortSelect";

// One category (or subcategory), or the whole catalog when there is none: same cards, order and pages. A search
// (?q=) narrows any of them and titles the page with what was searched. Rendered inside a ListingNavigation.
export function CategoryListing({
  category,
  subcategory,
  categories,
  products,
  total,
  query,
  canSeePrices,
}: {
  category?: CategoryNode;
  subcategory?: Subcategory;
  categories: CategoryNode[];
  products: Product[];
  total: number;
  query: ListingQuery;
  canSeePrices: boolean;
}) {
  const shown = subcategory ?? category;
  const pages = Math.ceil(total / CATEGORY_PAGE_SIZE);
  const switched = query.offers || query.news;
  const { q } = query;
  const linkClasses =
    "font-bold text-navy transition-colors hover:text-blue focus-ring";

  return (
    <main className="page-width flex flex-col gap-8 pt-4 lg:pt-8">
      <div className="flex flex-col gap-6">
        {q ? (
          <Breadcrumb
            links={[{ href: "/categorias", label: "Catálogo" }]}
            current="Búsqueda"
          />
        ) : category ? (
          <Breadcrumb
            links={[
              { href: "/categorias", label: "Catálogo" },
              ...(subcategory
                ? [
                    {
                      href: `/categorias/${category.slug}`,
                      label: category.name,
                    },
                  ]
                : []),
            ]}
            current={shown!.name}
          />
        ) : (
          <Breadcrumb links={[]} current="Catálogo" />
        )}
        {/* The order sits beside the title from lg, in the same place with or without filters; on a phone it lives in the sheet. */}
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <div className="flex items-center gap-4">
            <span
              style={category && accentStyle(category.accent)}
              className={`flex size-14 flex-none mr-1 mb-1 items-center justify-center rounded-md border-2 bg-white text-navy ${
                category
                  ? "shadow-[4px_4px_0_var(--accent)]"
                  : "shadow-[4px_4px_0_var(--color-celeste)]"
              }`}
            >
              {createElement(
                q
                  ? Search
                  : category
                    ? categoryIcon(category.icon)
                    : LayoutGrid,
                { "aria-hidden": true, className: "size-6" },
              )}
            </span>
            <div className="flex flex-col gap-1">
              <h1 className="text-section text-navy">
                {q ? `Resultados para “${q}”` : (shown?.name ?? "Catálogo")}
              </h1>
              <p className="text-small text-muted">
                {total === 1 ? "1 producto" : `${total} productos`}
                {q && shown && ` en ${shown.name}`}
              </p>
            </div>
          </div>
          {total > 1 && (
            <div className="hidden lg:block">
              <SortSelect canSeePrices={canSeePrices} />
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start lg:gap-8">
        <FilterPanel categories={categories} />
        <div className="flex min-w-0 flex-col gap-6">
          <FilterSheet
            categories={categories}
            query={query}
            total={total}
            canSeePrices={canSeePrices}
          />

          <ListingResults>
            <ActiveFilters
              filters={query}
              category={category}
              subcategory={subcategory}
            />

            {products.length > 0 ? (
              <ul className="grid gap-4 sm:grid-cols-2 md:gap-6 xl:grid-cols-3">
                {products.map((product) => (
                  <li key={product.code}>
                    <ProductCard product={product} />
                  </li>
                ))}
              </ul>
            ) : (
              <section
                aria-labelledby="empty"
                className="flex flex-col items-start gap-4 rounded-lg border-2 bg-paper p-6 lg:p-8"
              >
                <h2 id="empty" className="text-xl font-bold text-navy">
                  {switched
                    ? "No hay productos con estos filtros."
                    : q
                      ? `No encontramos productos para “${q}”.`
                      : category
                        ? "Todavía no hay productos en esta categoría."
                        : "Todavía no hay productos en el catálogo."}
                </h2>
                {switched ? (
                  <ListingLink
                    changes={NO_FILTERS}
                    className={buttonClasses("secondary")}
                  >
                    Limpiar filtros
                  </ListingLink>
                ) : q ? (
                  <>
                    <p>
                      Probá con otras palabras o con el código del producto
                      {category && (
                        <>
                          , o{" "}
                          <ListingLink
                            changes={{ slug: undefined }}
                            className={linkClasses}
                          >
                            buscá en todo el catálogo
                          </ListingLink>
                        </>
                      )}
                      . También podés elegir una categoría:
                    </p>
                    <ul className="flex flex-wrap gap-2">
                      {categories.map((option) => (
                        <li key={option.slug}>
                          <Link
                            href={`/categorias/${option.slug}`}
                            style={accentStyle(option.accent)}
                            className="flex items-center gap-1.5 rounded-full border-2 border-(--accent) bg-white px-3 py-1.5 font-bold text-navy transition-colors hover:bg-surface focus-ring"
                          >
                            {createElement(categoryIcon(option.icon), {
                              "aria-hidden": true,
                              className: "size-4 flex-none",
                            })}
                            {option.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  category && (
                    <p>
                      Mientras tanto, elegí otra categoría o{" "}
                      <Link href="/categorias" className={linkClasses}>
                        mirá todo el catálogo
                      </Link>
                      .
                    </p>
                  )
                )}
              </section>
            )}

            {pages > 1 && (
              <Pagination
                page={query.page}
                pages={pages}
                PageLink={ListingPageLink}
              />
            )}
          </ListingResults>
        </div>
      </div>
    </main>
  );
}

// The listing's layout before its data: breadcrumb, title, the filters (panel from lg, sheet button below) and a page of
// cards. Shared by the catalog and the category pages, which differ only in what they announce.
export function CategoryListingSkeleton({ label }: { label: string }) {
  return (
    <main className="page-width flex flex-col gap-8 pt-4 lg:pt-8">
      <LoadingStatus label={label} />
      <div className="flex flex-col gap-6">
        <TextBone className="w-40 text-small" />
        <div className="flex items-end justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="mr-1 mb-1 size-14 flex-none rounded-md border-2 bg-white shadow-[4px_4px_0_var(--color-celeste)]" />
            <div className="flex flex-col gap-1">
              <TextBone className="w-56 max-w-[60vw] text-section" />
              <TextBone className="w-24 text-small" />
            </div>
          </div>
          <Bone className="hidden h-11 w-56 lg:block" />
        </div>
      </div>
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start lg:gap-8">
        <div className="hidden h-150 rounded-lg border-2 bg-paper shadow-hard lg:block" />
        <div className="flex min-w-0 flex-col gap-6">
          <div className="py-2 lg:hidden">
            <div className="min-h-12 rounded-md border-2 bg-white shadow-hard-sm" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 md:gap-6 xl:grid-cols-3">
            {Array.from({ length: 6 }, (_, card) => (
              <ProductCardSkeleton key={card} />
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
