import { describe, expect, it } from "vitest";

import { ordersHref, ordersQueryFrom } from "./ordersQuery";

describe("ordersQueryFrom", () => {
  it("reads the client search cleaned for the filter, the page, the size and the order", () => {
    expect(
      ordersQueryFrom({
        cliente: "San (Martín)",
        pagina: "3",
        "por-pagina": "30",
        orden: "-date",
      }),
    ).toEqual({
      client: "San Martín",
      page: 3,
      pageSize: 30,
      preferredPageSize: 5,
      order: { column: "date", descending: true },
    });
  });

  it("reads the size from the address, then the saved one, then 5", () => {
    expect(ordersQueryFrom({ "por-pagina": "7" }, "50").pageSize).toBe(50);
    expect(ordersQueryFrom({ "por-pagina": "10" }, "50").pageSize).toBe(10);
    expect(ordersQueryFrom({}).pageSize).toBe(5);
  });

  it("sorts only by the columns the server knows", () => {
    expect(ordersQueryFrom({ orden: "date" }).order).toEqual({
      column: "date",
      descending: false,
    });
    expect(ordersQueryFrom({ orden: "-total" }).order).toEqual({
      column: "total",
      descending: true,
    });
    expect(ordersQueryFrom({ orden: "client" }).order).toBeUndefined();
    expect(ordersQueryFrom({}).order).toBeUndefined();
  });
});

describe("ordersHref", () => {
  it("is the plain address by default and keeps the view otherwise", () => {
    expect(ordersHref(ordersQueryFrom({}))).toBe("/admin/pedidos");
    expect(ordersHref(ordersQueryFrom({}, "30"))).toBe("/admin/pedidos");

    const query = ordersQueryFrom({
      cliente: "San",
      orden: "date",
      pagina: "2",
    });
    expect(ordersHref(query)).toBe(
      "/admin/pedidos?cliente=San&orden=date&por-pagina=5&pagina=2",
    );
  });
});
