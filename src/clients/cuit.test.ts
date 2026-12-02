import { expect, test } from "vitest";

import { formatCuit, isValidCuit } from "./cuit";

test("accepts a CUIT whose check digit matches", () => {
  expect(isValidCuit("20123456786")).toBe(true);
});

test("accepts a CUIT whose check digit is 0", () => {
  expect(isValidCuit("20123456700")).toBe(true);
});

test("rejects a CUIT with two digits transposed", () => {
  expect(isValidCuit("20123456876")).toBe(false);
});

test("rejects a CUIT whose expected check digit would be 10", () => {
  expect(isValidCuit("20000000010")).toBe(false);
  expect(isValidCuit("20000000019")).toBe(false);
});

test("rejects anything that is not 11 digits", () => {
  expect(isValidCuit("2012345678")).toBe(false);
  expect(isValidCuit("20-12345678-6")).toBe(false);
});

test("formats a CUIT with its dashes", () => {
  expect(formatCuit("20123456786")).toBe("20-12345678-6");
});
