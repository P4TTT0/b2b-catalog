import { expect, test } from "vitest";

import { normalizeCode } from "./code";

test("numeric codes lose their padding zeros", () => {
  expect(normalizeCode("0000033030")).toBe("33030");
  expect(normalizeCode(" 0000000007 ")).toBe("7");
});

test("a code made only of zeros keeps one", () => {
  expect(normalizeCode("0000000000")).toBe("0");
});

test("codes with letters are only trimmed", () => {
  expect(normalizeCode(" CU-0412 ")).toBe("CU-0412");
  expect(normalizeCode("00A12")).toBe("00A12");
});

test("the case of a code is kept", () => {
  expect(normalizeCode("Cu-0412")).toBe("Cu-0412");
});

test("an empty code stays empty", () => {
  expect(normalizeCode("   ")).toBe("");
});
