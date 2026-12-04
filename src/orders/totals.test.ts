import { expect, test } from "vitest";

import { cartTotals, minimumProgress, missingForMinimum } from "./totals";

test("an empty cart totals zero", () => {
  expect(cartTotals([])).toEqual({ net: 0, iva: 0, total: 0 });
});

test("the net total sums quantity times price, and IVA is 21% of it rounded once", () => {
  // 3 × 0.10 is 0.30000000000000004 in floats: cents keep it exact.
  const totals = cartTotals([
    { quantity: 3, unitPrice: 0.1 },
    { quantity: 12, unitPrice: 1990.33 },
  ]);
  expect(totals.net).toBe(23884.26);
  // 21% of 23884.26 is 5015.6946, rounded once to 5015.69.
  expect(totals.iva).toBe(5015.69);
  expect(totals.total).toBe(28899.95);
});

test("the missing amount is what the net total lacks from the minimum, never negative", () => {
  expect(missingForMinimum(0, 130_000)).toBe(130_000);
  expect(missingForMinimum(100_000, 130_000)).toBe(30_000);
  expect(missingForMinimum(130_000, 130_000)).toBe(0);
  expect(missingForMinimum(200_000, 130_000)).toBe(0);
  expect(missingForMinimum(0.1 + 0.2, 1)).toBe(0.7);
});

test.each([
  [65_000, 130_000, 50],
  [130_000, 130_000, 100],
  [200_000, 130_000, 100],
  [50_000, 0, 100],
])(
  "a net of %d against a minimum of %d is %d%% of the way",
  (net, min, progress) => {
    expect(minimumProgress(net, min)).toBe(progress);
  },
);
