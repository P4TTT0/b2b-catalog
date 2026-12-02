import { expect, test } from "vitest";

import { formatUnitPrice, formatPrice } from "./price";

test("formats a price in Argentine pesos", () => {
  // Intl separates the symbol with a no-break space.
  expect(formatPrice(2450).replace(/\s/g, " ")).toBe("$ 2.450,00");
});

test("a card price drops cents that are zero", () => {
  expect(formatUnitPrice(2450).replace(/\s/g, " ")).toBe("$ 2.450");
  expect(formatUnitPrice(1234567).replace(/\s/g, " ")).toBe("$ 1.234.567");
});

test("a card price keeps cents that are not zero", () => {
  expect(formatUnitPrice(2450.5).replace(/\s/g, " ")).toBe("$ 2.450,50");
  expect(formatUnitPrice(995.99).replace(/\s/g, " ")).toBe("$ 995,99");
});
