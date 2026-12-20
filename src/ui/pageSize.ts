export const PAGE_SIZES = [5, 10, 30, 50, 100] as const;
export const DEFAULT_PAGE_SIZE = 5;

const YEAR = 60 * 60 * 24 * 365;

// The cookie that remembers a table's rows per page. A cookie, not local storage: the server paginates, so it has to
// know the size on the first render. (A colon is not valid in a cookie name.)
export const pageSizeCookie = (tableId: string) =>
  `datatable-${tableId}-per-page`;

const valid = (value: unknown) =>
  PAGE_SIZES.find((size) => String(size) === value);

// A size in the address (a shared link) wins over the one the user saved, which wins over the default. A value that is
// not one of the sizes is ignored.
export function pageSizeFrom(urlValue: unknown, cookieValue: unknown) {
  return valid(urlValue) ?? valid(cookieValue) ?? DEFAULT_PAGE_SIZE;
}

// Browser only: remembers the size the user chose for this table.
export function savePageSize(tableId: string, size: number) {
  document.cookie = `${pageSizeCookie(tableId)}=${size}; path=/admin; max-age=${YEAR}; samesite=lax`;
}
