import { expect, test } from "vitest";

import { quantityOptions } from "./QuantitySelect";

test("the list starts at the minimum and moves by whole steps", () => {
  const options = quantityOptions({ value: 20, min: 20, step: 10 });
  expect(options.slice(0, 4)).toEqual([20, 30, 40, 50]);
  expect(options).toHaveLength(100);
});

test("a quantity above the usual list still appears in it", () => {
  expect(quantityOptions({ value: 3000, min: 6, step: 6 }).at(-1)).toBe(3000);
});

test("an optional quantity can go back to 0", () => {
  expect(
    quantityOptions({ value: 0, min: 6, step: 6, optional: true }).slice(0, 3),
  ).toEqual([0, 6, 12]);
});

test("a capped list ends at the cap", () => {
  expect(quantityOptions({ value: 18, min: 6, step: 6, max: 18 })).toEqual([
    6, 12, 18,
  ]);
});

test("a quantity off the rule, from before the rule changed, is listed in its place", () => {
  expect(quantityOptions({ value: 15, min: 12, step: 12 }).slice(0, 3)).toEqual(
    [12, 15, 24],
  );
});
