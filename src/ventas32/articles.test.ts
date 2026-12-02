import { expect, test } from "vitest";

import { readArticles } from "./articles";
import { buildDbf, type TestField } from "./buildDbf";
import { DbfError } from "./dbf";

const articleFields: TestField[] = [
  { name: "CODIGO", type: "C", length: 10 },
  { name: "DESC", type: "C", length: 35 },
  { name: "RUBRO", type: "N", length: 4 },
  { name: "SRUBRO", type: "N", length: 6 },
  { name: "EN_LISTA", type: "C", length: 1 },
  { name: "ACTIVO", type: "L", length: 1 },
];
const article = (
  code: string,
  desc: string,
  rubro = "3",
  srubro = "12",
  listed = "S",
  active = "T",
) => ({
  CODIGO: code,
  DESC: desc,
  RUBRO: rubro,
  SRUBRO: srubro,
  EN_LISTA: listed,
  ACTIVO: active,
});

const rubros = buildDbf(
  [
    { name: "CTRG", type: "C", length: 1 },
    { name: "CCON", type: "N", length: 4 },
    { name: "DLNG", type: "C", length: 20 },
  ],
  [
    { CTRG: "R", CCON: "3", DLNG: "LIBRERIA" },
    { CTRG: "X", CCON: "3", DLNG: "NOT A RUBRO" },
  ],
);
const subrubros = buildDbf(
  [
    { name: "CTRG", type: "C", length: 1 },
    { name: "CCON", type: "N", length: 6 },
    { name: "DLNG", type: "C", length: 50 },
  ],
  [{ CTRG: "S", CCON: "12", DLNG: "CUADERNOS" }],
);

const read = (rows: ReturnType<typeof article>[]) =>
  readArticles(buildDbf(articleFields, rows), rubros, subrubros);

test("resolves the rubro and subrubro names and keeps the codes as plain numbers", () => {
  const { products } = read([article("0000033030", "CUADERNO A4")]);

  expect(products).toEqual([
    {
      code: "33030",
      name: "CUADERNO A4",
      rubro_code: "3",
      rubro_name: "LIBRERIA",
      subrubro_code: "12",
      subrubro_name: "CUADERNOS",
      is_listed: true,
    },
  ]);
});

test("a product is listed only when it is active and EN_LISTA is S", () => {
  const { products } = read([
    article("1", "A"),
    article("2", "B", "3", "12", "N"),
    article("3", "C", "3", "12", "S", "F"),
    article("4", "D", "3", "12", "N", "F"),
  ]);

  expect(products.map((p) => p.is_listed)).toEqual([true, false, false, false]);
});

test("an article without a known rubro keeps the code and no name", () => {
  const { products } = read([article("1", "A", "99", "")]);

  expect(products[0]).toMatchObject({
    rubro_code: "99",
    rubro_name: null,
    subrubro_code: null,
    subrubro_name: null,
  });
});

test("skips blank codes and names and counts them", () => {
  const result = read([
    article("", "NO CODE"),
    article("5", ""),
    article("6", "OK"),
  ]);

  expect(result.products.map((p) => p.code)).toEqual(["6"]);
  expect(result.invalid).toBe(2);
});

test("a repeated code keeps the last row and counts the duplicate", () => {
  const result = read([article("0000000007", "FIRST"), article("7", "SECOND")]);

  expect(result.products).toHaveLength(1);
  expect(result.products[0].name).toBe("SECOND");
  expect(result.duplicates).toBe(1);
});

test("codes that differ only in case are duplicates, like in the database", () => {
  const result = read([article("cu-1", "FIRST"), article("CU-1", "SECOND")]);

  expect(result.products).toHaveLength(1);
  expect(result.duplicates).toBe(1);
});

test("a blank ACTIVO is not active and does not stop the sync", () => {
  const { products } = read([article("1", "A", "3", "12", "S", "")]);

  expect(products[0].is_listed).toBe(false);
});

test("deleted records are ignored and a file with no usable article is refused", () => {
  const bytes = buildDbf(articleFields, [article("1", "GONE")], {
    deleted: [0],
  });

  expect(() => readArticles(bytes, rubros, subrubros)).toThrow(DbfError);
});

test("a layout that is not the expected one is refused", () => {
  const wrong = buildDbf(
    articleFields.map((f) =>
      f.name === "ACTIVO" ? { ...f, type: "C" as const } : f,
    ),
    [article("1", "A")],
  );

  expect(() => readArticles(wrong, rubros, subrubros)).toThrow(/ACTIVO/);
});

test("a code-table row without a code does not name the articles that have no rubro", () => {
  const withBlankRows = (fields: TestField[], row: Record<string, string>) =>
    buildDbf(fields, [row]);
  const { products } = readArticles(
    buildDbf(articleFields, [article("1", "A", "", "")]),
    withBlankRows(
      [
        { name: "CTRG", type: "C", length: 1 },
        { name: "CCON", type: "N", length: 4 },
        { name: "DLNG", type: "C", length: 20 },
      ],
      { CTRG: "R", CCON: "", DLNG: "WITHOUT CODE" },
    ),
    withBlankRows(
      [
        { name: "CCON", type: "N", length: 6 },
        { name: "DLNG", type: "C", length: 50 },
      ],
      { CCON: "", DLNG: "WITHOUT CODE" },
    ),
  );

  expect(products[0]).toMatchObject({
    rubro_name: null,
    subrubro_name: null,
  });
});
