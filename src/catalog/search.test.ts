import { expect, test } from "vitest";

import { MAX_SEARCH_LENGTH, searchFrom, searchWords } from "./search";

test("a search from the URL is trimmed, and an empty one is no search", () => {
  expect(searchFrom("  lápiz  ")).toBe("lápiz");
  expect(searchFrom("   ")).toBeUndefined();
  expect(searchFrom("%%")).toBeUndefined();
  expect(searchFrom(undefined)).toBeUndefined();
  expect(searchFrom(["a", "b"])).toBeUndefined();
});

test("a long search is cut to length", () => {
  expect(searchFrom("a".repeat(500))).toHaveLength(MAX_SEARCH_LENGTH);
});

test("the words match the database's search text: lowercase and without accents", () => {
  expect(searchWords("Lápices  de COLORES")).toEqual([
    "lapices",
    "de",
    "colores",
  ]);
  expect(searchWords("Año ñandú")).toEqual(["ano", "nandu"]);
});

test("a product code keeps its dash", () => {
  expect(searchWords("CU-0412")).toEqual(["cu-0412"]);
});

test("dashes alone are no search: they would match almost every code", () => {
  expect(searchWords("- -- cinta")).toEqual(["cinta"]);
  expect(searchFrom("-")).toBeUndefined();
  expect(searchFrom("--")).toBeUndefined();
});

test("wildcards and punctuation never reach the database", () => {
  expect(searchWords("%_*,()")).toEqual([]);
  expect(searchWords("cinta,adhesiva")).toEqual(["cinta", "adhesiva"]);
});
