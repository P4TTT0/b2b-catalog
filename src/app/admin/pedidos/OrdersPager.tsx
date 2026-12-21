"use client";

import Link from "next/link";

import { Pagination, pageButtonClass } from "@/catalog/Pagination";
import { PAGE_SIZES, savePageSize } from "@/ui/pageSize";

import { ORDERS_TABLE_ID, ordersHref, type OrdersQuery } from "./ordersQuery";

// The footer of the table: how many rows each page holds, then the pages. Changing the size starts over at page 1.
export function OrdersPager({
  query,
  pages,
}: {
  query: OrdersQuery;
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
              <Link
                href={ordersHref({ ...query, pageSize: size, page: 1 })}
                onClick={() => savePageSize(ORDERS_TABLE_ID, size)}
                aria-current={size === query.pageSize ? "true" : undefined}
                aria-label={`${size} por página`}
                className={pageButtonClass(size === query.pageSize)}
              >
                {size}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {pages > 1 && (
        <Pagination
          page={query.page}
          pages={pages}
          PageLink={({ page: to, ...props }) => (
            <Link href={ordersHref({ ...query, page: to })} {...props} />
          )}
        />
      )}
    </div>
  );
}
