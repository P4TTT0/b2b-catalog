import { expect, test } from "vitest";

import { fillerRowCount } from "./noteRows";

const lines = (count: number, text = "Goma") => Array(count).fill(text);

test("fills the first page up to its capacity", () => {
  expect(fillerRowCount(lines(9))).toBe(16);
  expect(fillerRowCount(lines(25))).toBe(0);
});

test("a long description takes more than one row", () => {
  expect(fillerRowCount([...lines(8), "x".repeat(130)])).toBe(25 - 8 - 2);
});

test("a second page is filled to the end of that page too", () => {
  expect(fillerRowCount(lines(30))).toBe(27);
  expect(fillerRowCount(lines(57))).toBe(0);
});
