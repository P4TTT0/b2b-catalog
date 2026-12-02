import { expect, test } from "vitest";

import { buildDbf, type TestField } from "./buildDbf";
import { DbfError } from "./dbf";
import { readPriceList } from "./priceList";

const fields: TestField[] = [
  { name: "CLISTA", type: "N", length: 4 },
  { name: "CODIGO", type: "C", length: 10 },
  { name: "FECHA_MOD", type: "D", length: 8 },
  { name: "VENTAU", type: "N", length: 16, decimals: 4 },
];
const row = (list: string, code: string, date: string, price: string) => ({
  CLISTA: list,
  CODIGO: code,
  FECHA_MOD: date,
  VENTAU: price,
});

test("keeps only list 1, with normalized codes", () => {
  const bytes = buildDbf(fields, [
    row("1", "0000033030", "20261101", "100.5000"),
    row("1", "CU-0412", "20261101", "20.0000"),
    row("2", "0000000999", "20030101", "5.0000"),
  ]);

  expect(readPriceList(bytes)).toEqual({
    prices: [
      { code: "33030", price: 100.5 },
      { code: "CU-0412", price: 20 },
    ],
    duplicates: 0,
    invalid: 0,
  });
});

test("a repeated code keeps the latest modification and counts the duplicate", () => {
  const bytes = buildDbf(fields, [
    row("1", "0000268005", "20261110", "300.0000"),
    row("1", "0000268005", "20261105", "250.0000"),
    row("1", "268005", "20261111", "310.0000"),
  ]);

  expect(readPriceList(bytes)).toEqual({
    prices: [{ code: "268005", price: 310 }],
    duplicates: 2,
    invalid: 0,
  });
});

test("two rows with the same date keep the later one, and an empty date loses", () => {
  const bytes = buildDbf(fields, [
    row("1", "100", "20261101", "10.0000"),
    row("1", "100", "20261101", "11.0000"),
    row("1", "200", "", "20.0000"),
    row("1", "200", "20261101", "21.0000"),
    row("1", "300", "20261101", "30.0000"),
    row("1", "300", "", "31.0000"),
  ]);

  expect(readPriceList(bytes).prices).toEqual([
    { code: "100", price: 11 },
    { code: "200", price: 21 },
    { code: "300", price: 30 },
  ]);
});

test("a row without code or with a price the database cannot hold is skipped and counted", () => {
  const bytes = buildDbf(fields, [
    row("1", "", "20261101", "5.0000"),
    row("1", "999", "20261101", "10000000000.0000"),
    row("1", "abc", "20261101", "not a number"),
    row("1", "100", "20261101", "7.0000"),
  ]);

  expect(readPriceList(bytes)).toEqual({
    prices: [{ code: "100", price: 7 }],
    duplicates: 0,
    invalid: 3,
  });
});

test("a blank price is kept as 0 for the database to skip and count", () => {
  const bytes = buildDbf(fields, [row("1", "100", "20261101", "")]);
  expect(readPriceList(bytes).prices).toEqual([{ code: "100", price: 0 }]);
});

test("a file without a usable row of list 1 is refused", () => {
  const onlyOldLists = buildDbf(fields, [
    row("2", "100", "20030101", "5.0000"),
  ]);
  expect(() => readPriceList(onlyOldLists)).toThrow(DbfError);
  expect(() => readPriceList(buildDbf(fields, []))).toThrow(DbfError);
});
