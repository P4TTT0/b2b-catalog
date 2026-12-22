import { expect, it } from "vitest";

import { ordersHref, ordersQueryFrom } from "./ordersQuery";

it("reads the client search cleaned for the filter, and sorts by date and total only", () => {
  expect(ordersQueryFrom({ cliente: "San (Martín)" }).client).toBe(
    "San Martín",
  );
  expect(ordersQueryFrom({}).client).toBe("");
  expect(ordersQueryFrom({ orden: "-total" }).order).toEqual({
    column: "total",
    descending: true,
  });
  expect(ordersQueryFrom({ orden: "date" }).order?.column).toBe("date");
  expect(ordersQueryFrom({ orden: "client" }).order).toBeUndefined();
});

it("writes the search with the sort and the paging, and nothing by default", () => {
  expect(ordersHref(ordersQueryFrom({}))).toBe("/admin/pedidos");
  expect(
    ordersHref(
      ordersQueryFrom({ cliente: "San", orden: "-total", pagina: "2" }),
    ),
  ).toBe("/admin/pedidos?cliente=San&orden=-total&por-pagina=5&pagina=2");
});
