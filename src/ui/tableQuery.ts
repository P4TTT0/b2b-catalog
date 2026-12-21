import { pageSizeFrom } from "./pageSize";

export type TableOrder<Column extends string> = {
  column: Column;
  descending: boolean;
};

// "?orden=price" sorts ascending and "?orden=-price" descending; anything that is not one of `columns` is no order.
export function orderFrom<Column extends string>(
  value: unknown,
  columns: readonly Column[],
): TableOrder<Column> | undefined {
  if (typeof value !== "string") return undefined;
  const descending = value.startsWith("-");
  const column = columns.find(
    (candidate) => candidate === value.slice(descending ? 1 : 0),
  );
  return column && { column, descending };
}

// What the page and size of a table need from the address and from the cookie of the size the user saved.
export function pagingFrom(
  page: number,
  urlSize: unknown,
  savedSize: string | undefined,
) {
  return {
    page,
    pageSize: pageSizeFrom(urlSize, savedSize),
    preferredPageSize: pageSizeFrom(undefined, savedSize),
  };
}

// Defaults stay out of the address. Past the first page the size always goes in: it decides which rows the page
// holds, and the saved size can change before a reload or a shared link.
export function setTableParams(
  params: URLSearchParams,
  query: {
    order?: TableOrder<string>;
    page: number;
    pageSize: number;
    preferredPageSize: number;
  },
) {
  if (query.order) {
    params.set(
      "orden",
      `${query.order.descending ? "-" : ""}${query.order.column}`,
    );
  }
  if (query.page > 1 || query.pageSize !== query.preferredPageSize) {
    params.set("por-pagina", String(query.pageSize));
  }
  if (query.page > 1) params.set("pagina", String(query.page));
}
