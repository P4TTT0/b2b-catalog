import { describe, expect, test } from "vitest";

import { buildDbf, type TestField } from "./buildDbf";
import { DbfError, parseDbf } from "./dbf";

const fields: TestField[] = [
  { name: "CLISTA", type: "N", length: 4 },
  { name: "CODIGO", type: "C", length: 10 },
  { name: "VENTAU", type: "N", length: 16, decimals: 4 },
  { name: "OTHER", type: "C", length: 3 },
];
const wanted = {
  CLISTA: { type: "N", length: 4 },
  CODIGO: { type: "C", length: 10 },
  VENTAU: { type: "N", length: 16 },
} as const;
const rows = [
  { CLISTA: "1", CODIGO: "0000033030", VENTAU: "1234.5000", OTHER: "abc" },
  { CLISTA: "2", CODIGO: "CU-0412", VENTAU: "9.0000", OTHER: "" },
];

test("reads the requested fields of each record, trimmed", () => {
  expect(parseDbf(buildDbf(fields, rows), wanted)).toEqual([
    { CLISTA: "1", CODIGO: "0000033030", VENTAU: "1234.5000" },
    { CLISTA: "2", CODIGO: "CU-0412", VENTAU: "9.0000" },
  ]);
});

test("a blank numeric field reads as empty text", () => {
  const blank = [{ CLISTA: "1", CODIGO: "7", VENTAU: "", OTHER: "" }];
  expect(parseDbf(buildDbf(fields, blank), wanted)[0].VENTAU).toBe("");
});

test("skips deleted records", () => {
  const bytes = buildDbf(fields, rows, { deleted: [0] });
  expect(parseDbf(bytes, wanted).map((r) => r.CODIGO)).toEqual(["CU-0412"]);
});

test("accepts a file with or without the end mark", () => {
  const bytes = buildDbf(fields, rows, { endMark: false });
  expect(parseDbf(bytes, wanted)).toHaveLength(2);
});

describe("refuses a file that is not what it expects", () => {
  test("a copy cut short while Ventas 32 was writing", () => {
    const bytes = buildDbf(fields, rows);
    expect(() =>
      parseDbf(bytes.subarray(0, bytes.length - 20), wanted),
    ).toThrow(/incomplete copy/);
  });

  test("bytes after the last record", () => {
    const bytes = buildDbf(fields, rows, { endMark: false });
    const longer = new Uint8Array([...bytes, 0, 0]);
    expect(() => parseDbf(longer, wanted)).toThrow(DbfError);
  });

  test("another dBase version", () => {
    const bytes = buildDbf(fields, rows);
    bytes[0] = 0x83;
    expect(() => parseDbf(bytes, wanted)).toThrow(/version/);
  });

  test("a missing field", () => {
    const bytes = buildDbf(fields.slice(0, 2), rows);
    expect(() => parseDbf(bytes, wanted)).toThrow("Missing field VENTAU");
  });

  test("a field of another type or length", () => {
    const changed = fields.map((f) =>
      f.name === "CODIGO" ? { ...f, length: 8 } : f,
    );
    expect(() => parseDbf(buildDbf(changed, []), wanted)).toThrow(
      "Field CODIGO is C(8), expected C(10)",
    );
  });

  test("a field list that never ends", () => {
    const bytes = buildDbf(fields, rows);
    bytes[32 + fields.length * 32] = 0x20; // the 0x0D terminator
    expect(() => parseDbf(bytes, wanted)).toThrow(/Field list/);
  });

  test("field lengths that do not fill the record", () => {
    const bytes = buildDbf(fields, rows, { endMark: false });
    bytes[32 + 16] += 1; // the first field claims one more byte than the record has
    expect(() => parseDbf(bytes, wanted)).toThrow(/record length/);
  });

  test("something that is not a DBF", () => {
    expect(() => parseDbf(new Uint8Array(10), wanted)).toThrow("Not a DBF");
  });
});
