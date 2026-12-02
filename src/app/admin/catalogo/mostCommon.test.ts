import { expect, test } from "vitest";

import { mostCommon } from "./mostCommon";

test("picks the value that appears most often", () => {
  expect(mostCommon(["a", "b", "b", "c", "b", "a"])).toBe("b");
});

test("a tie goes to the one that appeared first", () => {
  expect(mostCommon(["x", "y", "y", "x"])).toBe("x");
});

test("is null without values", () => {
  expect(mostCommon([])).toBeNull();
});
