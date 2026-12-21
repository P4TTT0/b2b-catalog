"use client";

import { Pagination, pageButtonClass } from "@/catalog/Pagination";
import { PAGE_SIZES, savePageSize } from "@/ui/pageSize";

import { LoadingLink } from "./catalogo/CatalogLoading";

// The footer of an admin table: how many rows each page holds, then the pages. Changing the size starts over at page 1
// and is remembered per table in a cookie. `hrefFor` builds the address of a page at a size.
export function TablePager({
  tableId,
  page,
  pages,
  pageSize,
  hrefFor,
}: {
  tableId: string;
  page: number;
  pages: number;
  pageSize: number;
  hrefFor: (page: number, pageSize: number) => string;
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
                href={hrefFor(1, size)}
                onClick={() => savePageSize(tableId, size)}
                aria-current={size === pageSize ? "true" : undefined}
                aria-label={`${size} por página`}
                className={pageButtonClass(size === pageSize)}
              >
                {size}
              </LoadingLink>
            </li>
          ))}
        </ul>
      </nav>
      {pages > 1 && (
        <Pagination
          page={page}
          pages={pages}
          PageLink={({ page: to, ...props }) => (
            <LoadingLink
              href={hrefFor(to, pageSize)}
              scrollToPanel
              {...props}
            />
          )}
        />
      )}
    </div>
  );
}
