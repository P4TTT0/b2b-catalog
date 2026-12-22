import { expect, test } from "vitest";

import { orderFrom, setTableParams } from "./tableQuery";

const columns = ["name", "price"] as const;

test("orderFrom takes a listed column, with a dash for descending, and nothing else", () => {
  expect(orderFrom("price", columns)).toEqual({
    column: "price",
    descending: false,
  });
  expect(orderFrom("-name", columns)).toEqual({
    column: "name",
    descending: true,
  });
  for (const value of ["city", "-", "--name", ["name"], undefined]) {
    expect(orderFrom(value, columns)).toBeUndefined();
  }
});

test("setTableParams leaves the defaults out and always names the size past the first page", () => {
  const write = (query: Parameters<typeof setTableParams>[1]) => {
    const params = new URLSearchParams();
    setTableParams(params, query);
    return params.toString();
  };
  const first = { page: 1, pageSize: 5, preferredPageSize: 5 };
  expect(write(first)).toBe("");
  expect(write({ ...first, pageSize: 10 })).toBe("por-pagina=10");
  expect(write({ ...first, page: 2 })).toBe("por-pagina=5&pagina=2");
  expect(write({ ...first, order: { column: "name", descending: true } })).toBe(
    "orden=-name",
  );
});
