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

test("a note takes room on the first page", () => {
  const withoutNote = fillerRowCount(lines(9));
  const short = fillerRowCount(lines(9), "Si no hay azul, mandar rojo");
  const long = fillerRowCount(lines(9), "x".repeat(500));

  expect(short).toBeLessThan(withoutNote);
  expect(long).toBeLessThan(short);
  expect(fillerRowCount(lines(9), undefined)).toBe(withoutNote);
});

test("each line break in the note counts as a line", () => {
  const oneLine = fillerRowCount(lines(9), "a".repeat(40));
  const fourLines = fillerRowCount(lines(9), "a\nb\nc\nd");

  expect(fourLines).toBeLessThan(oneLine);
});

test("the note's rows count toward the pagination of a long order", () => {
  // A one-line note takes 2 rows: 26 + 2 overflow the first page (25) by 3, so 29 rows are left on page 2.
  expect(fillerRowCount(lines(26), "Cambiar el color")).toBe(29);
  // A note that closes the first page exactly leaves nothing to fill.
  expect(fillerRowCount(lines(23), "Cambiar el color")).toBe(0);
});
