// @vitest-environment jsdom
import { expect, test } from "vitest";

import { pageSizeFrom, savePageSize } from "./pageSize";

test("the address wins over the saved size, which wins over the default", () => {
  expect(pageSizeFrom("30", "100")).toBe(30);
  expect(pageSizeFrom(undefined, "100")).toBe(100);
  expect(pageSizeFrom(undefined, undefined)).toBe(5);
});

test("a value that is not one of the sizes is ignored, wherever it comes from", () => {
  expect(pageSizeFrom("7", "100")).toBe(100);
  expect(pageSizeFrom(["30"], "10")).toBe(10);
  expect(pageSizeFrom("30", "7")).toBe(30);
  expect(pageSizeFrom("abc", "7")).toBe(5);
});

test("savePageSize writes the table's cookie", () => {
  const set = spyOnCookie();
  savePageSize("t", 30);
  expect(set.at(-1)).toBe(
    "datatable-t-per-page=30; path=/admin; max-age=31536000; samesite=lax",
  );
});

function spyOnCookie() {
  const writes: string[] = [];
  Object.defineProperty(document, "cookie", {
    configurable: true,
    get: () => "",
    set: (value: string) => void writes.push(value),
  });
  return writes;
}
