"use client";

import { Pagination, pageButtonClass } from "@/catalog/Pagination";

import { LoadingLink } from "./CatalogLoading";
import { PAGE_SIZES, savePageSize } from "@/ui/pageSize";

import {
  CATALOG_TABLE_ID,
  catalogHref,
  type CatalogQuery,
} from "./catalogQuery";

// The footer of the table: how many rows each page holds, then the pages. Changing the size starts over at page 1.
export function CatalogPager({
  query,
  pages,
}: {
  query: CatalogQuery;
  pages: number;
}) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-x-6 gap-y-3">
      <nav aria-label="Filas por página" className="flex items-center gap-2">
        <span aria-hidden="true" className="text-small text-muted">
          Por página
        </span>
        <ul className="flex gap-1">
          {PAGE_SIZES.map((size) => (
            <li key={size}>
              <LoadingLink
                href={catalogHref({ ...query, pageSize: size, page: 1 })}
                onClick={() => savePageSize(CATALOG_TABLE_ID, size)}
                aria-current={size === query.pageSize ? "true" : undefined}
                aria-label={`${size} por página`}
                className={pageButtonClass(size === query.pageSize)}
              >
                {size}
              </LoadingLink>
            </li>
          ))}
        </ul>
      </nav>
      {pages > 1 && (
        <Pagination
          page={query.page}
          pages={pages}
          PageLink={({ page: to, ...props }) => (
            <LoadingLink
              href={catalogHref({ ...query, page: to })}
              scrollToPanel
              {...props}
            />
          )}
        />
      )}
    </div>
  );
}
