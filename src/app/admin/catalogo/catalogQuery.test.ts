import { describe, expect, it } from "vitest";

import { catalogHref, catalogQueryFrom, productFrom } from "./catalogQuery";

describe("catalogQueryFrom", () => {
  it("reads the search, the category, the filter and the page", () => {
    expect(
      catalogQueryFrom({
        q: "  Cuaderno ",
        categoria: "escritura",
        filtro: "sin-foto",
        pagina: "3",
      }),
    ).toEqual({
      q: "Cuaderno",
      category: "escritura",
      filter: "sin-foto",
      unlisted: false,
      page: 3,
      pageSize: 5,
      preferredPageSize: 5,
    });
  });

  it("ignores a filter it does not know and a malformed category", () => {
    const query = catalogQueryFrom({ filtro: "todos", categoria: "A B;" });
    expect(query.filter).toBeUndefined();
    expect(query.category).toBeUndefined();
  });

  it("drops the category and the filter in the unlisted view", () => {
    const query = catalogQueryFrom({
      estado: "no-listados",
      categoria: "escritura",
      filtro: "agotados",
    });
    expect(query).toMatchObject({
      unlisted: true,
      category: undefined,
      filter: undefined,
    });
  });
});

describe("page size and order", () => {
  it("reads the sizes it offers, then the saved one, then 5", () => {
    expect(catalogQueryFrom({ "por-pagina": "100" }).pageSize).toBe(100);
    expect(catalogQueryFrom({ "por-pagina": "7" }).pageSize).toBe(5);
    expect(catalogQueryFrom({ "por-pagina": ["30"] }).pageSize).toBe(5);
    expect(catalogQueryFrom({}).pageSize).toBe(5);
    expect(catalogQueryFrom({}, "30").pageSize).toBe(30);
    expect(catalogQueryFrom({ "por-pagina": "10" }, "30").pageSize).toBe(10);
  });

  it("reads the sortable columns, descending with a minus, and ignores the rest", () => {
    expect(catalogQueryFrom({ orden: "price" }).order).toEqual({
      column: "price",
      descending: false,
    });
    expect(catalogQueryFrom({ orden: "-name" }).order).toEqual({
      column: "name",
      descending: true,
    });
    expect(catalogQueryFrom({ orden: "code" }).order).toBeUndefined();
    expect(catalogQueryFrom({ orden: "--name" }).order).toBeUndefined();
    expect(catalogQueryFrom({}).order).toBeUndefined();
  });

  it("writes them to the address only when they are not the defaults, and reads them back", () => {
    const query = catalogQueryFrom({
      q: "bic",
      orden: "-price",
      "por-pagina": "30",
      pagina: "2",
    });
    const href = catalogHref(query);
    expect(href).toBe(
      "/admin/catalogo?q=bic&orden=-price&por-pagina=30&pagina=2",
    );
    expect(
      catalogQueryFrom(
        Object.fromEntries(new URL(href, "http://x").searchParams),
      ),
    ).toEqual(query);
    expect(
      catalogHref({
        ...query,
        order: undefined,
        pageSize: 5,
        preferredPageSize: 5,
        page: 1,
        q: undefined,
      }),
    ).toBe("/admin/catalogo");
  });
});

describe("the size a link leaves out", () => {
  const links = (params: Record<string, string>, saved?: string) =>
    catalogHref(catalogQueryFrom(params, saved));

  it("keeps a size from the address when it is not the saved one, so a shared link keeps its size", () => {
    expect(links({ "por-pagina": "5" }, "30")).toBe(
      "/admin/catalogo?por-pagina=5",
    );
  });

  it("keeps the size past the first page, so a page shows the same rows whatever size is saved later", () => {
    const pageThree = links({ pagina: "3" });
    expect(pageThree).toBe("/admin/catalogo?por-pagina=5&pagina=3");
    expect(
      catalogQueryFrom(
        Object.fromEntries(new URL(pageThree, "http://x").searchParams),
        "100",
      ).pageSize,
    ).toBe(5);
  });

  it("leaves out the saved size on the first page, and the default when nothing is saved", () => {
    expect(links({}, "30")).toBe("/admin/catalogo");
    expect(links({ "por-pagina": "30" }, "30")).toBe("/admin/catalogo");
    expect(links({ "por-pagina": "5" })).toBe("/admin/catalogo");
    expect(links({ "por-pagina": "10" })).toBe("/admin/catalogo?por-pagina=10");
  });
});

describe("catalogHref", () => {
  it("is the plain address without a view", () => {
    expect(
      catalogHref({
        unlisted: false,
        page: 1,
        pageSize: 5,
        preferredPageSize: 5,
      }),
    ).toBe("/admin/catalogo");
  });

  it("keeps the view and adds the open product", () => {
    expect(
      catalogHref(
        {
          q: "bic",
          filter: "oferta",
          unlisted: false,
          page: 2,
          pageSize: 5,
          preferredPageSize: 5,
        },
        "41210",
      ),
    ).toBe(
      "/admin/catalogo?q=bic&filtro=oferta&por-pagina=5&pagina=2&producto=41210",
    );
  });
});

it("productFrom reads the code or nothing", () => {
  expect(productFrom({ producto: " 41210 " })).toBe("41210");
  expect(productFrom({ producto: "" })).toBeUndefined();
  expect(productFrom({ producto: ["a", "b"] })).toBeUndefined();
});
