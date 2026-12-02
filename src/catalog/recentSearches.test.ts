import { expect, test } from "vitest";

import { withSearch } from "./recentSearches";

test("a new search goes first and the history keeps the last three", () => {
  expect(withSearch(["a1", "a2", "a3"], "cinta")).toEqual([
    "cinta",
    "a1",
    "a2",
  ]);
});

test("the same words in another case or accent are one search, with the newest spelling", () => {
  expect(withSearch(["Lápices", "cinta"], " lapices ")).toEqual([
    "lapices",
    "cinta",
  ]);
});

test("a search with no words is not kept", () => {
  expect(withSearch(["cinta"], "%%")).toEqual(["cinta"]);
});
