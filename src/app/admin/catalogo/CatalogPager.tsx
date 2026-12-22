"use client";

import { TablePager } from "../TablePager";
import {
  CATALOG_TABLE_ID,
  catalogHref,
  type CatalogQuery,
} from "./catalogQuery";

export function CatalogPager({
  query,
  pages,
}: {
  query: CatalogQuery;
  pages: number;
}) {
  return (
    <TablePager
      tableId={CATALOG_TABLE_ID}
      page={query.page}
      pages={pages}
      pageSize={query.pageSize}
      hrefFor={(page, pageSize) => catalogHref({ ...query, page, pageSize })}
    />
  );
}
