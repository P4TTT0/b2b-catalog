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

describe("catalogHref", () => {
  it("is the plain address without a view", () => {
    expect(catalogHref({ unlisted: false, page: 1 })).toBe("/admin/catalogo");
  });

  it("keeps the view and adds the open product", () => {
    expect(
      catalogHref(
        { q: "bic", filter: "oferta", unlisted: false, page: 2 },
        "41210",
      ),
    ).toBe("/admin/catalogo?q=bic&filtro=oferta&pagina=2&producto=41210");
  });
});

it("productFrom reads the code or nothing", () => {
  expect(productFrom({ producto: " 41210 " })).toBe("41210");
  expect(productFrom({ producto: "" })).toBeUndefined();
  expect(productFrom({ producto: ["a", "b"] })).toBeUndefined();
});
