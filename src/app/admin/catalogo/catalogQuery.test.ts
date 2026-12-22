import { describe, expect, it } from "vitest";

import { categorySlug } from "./categorySlug";
import {
  catalogHref,
  catalogQueryFrom,
  NO_CATEGORY,
  PILLS,
  pillIsActive,
  pillQuery,
  isVisibleView,
  productFrom,
  visibleQuery,
} from "./catalogQuery";

describe("catalogQueryFrom", () => {
  it("reads the search, the category and the column filters", () => {
    expect(
      catalogQueryFrom({
        q: "  Cuaderno ",
        categoria: "escritura",
        foto: "sin",
        oferta: "no",
        agotado: "si",
        revisar: "si",
        novedades: "si",
        pagina: "3",
      }),
    ).toEqual({
      q: "Cuaderno",
      category: "escritura",
      photo: "sin",
      sale: "no",
      soldOut: "si",
      review: true,
      novelty: true,
      unlisted: false,
      page: 3,
      pageSize: 5,
      preferredPageSize: 5,
    });
  });

  it("ignores values it does not know and a malformed category", () => {
    const query = catalogQueryFrom({
      categoria: "A B;",
      foto: "todas",
      oferta: ["si"],
      agotado: "talvez",
      revisar: "no",
      novedades: "no",
    });
    expect(query).toMatchObject({
      category: undefined,
      photo: undefined,
      sale: undefined,
      soldOut: undefined,
      review: undefined,
      novelty: undefined,
    });
  });

  it("reads the products without a category as a category", () => {
    expect(catalogQueryFrom({ categoria: NO_CATEGORY }).category).toBe(
      NO_CATEGORY,
    );
  });

  it("drops everything but the search in the unlisted view", () => {
    const query = catalogQueryFrom({
      estado: "no-listados",
      q: "bic",
      categoria: "escritura",
      foto: "sin",
      oferta: "si",
      agotado: "si",
      revisar: "si",
      novedades: "si",
      filtro: "agotados",
    });
    expect(query).toMatchObject({
      unlisted: true,
      q: "bic",
      category: undefined,
      photo: undefined,
      sale: undefined,
      soldOut: undefined,
      review: undefined,
      novelty: undefined,
    });
  });
});

describe("the old ?filtro= links", () => {
  it.each([
    ["sin-foto", { photo: "sin" }],
    ["revisar", { review: true }],
    ["agotados", { soldOut: "si" }],
    ["novedades", { novelty: true }],
    ["oferta", { sale: "si" }],
    ["sin-categoria", { category: NO_CATEGORY }],
  ])("%s becomes its column filter", (filtro, expected) => {
    const query = catalogQueryFrom({ filtro, q: "bic" });
    expect(query).toMatchObject({ q: "bic", ...expected });
    // The address it writes back uses the new params only.
    expect(catalogHref(query)).not.toContain("filtro");
    expect(catalogQueryFrom(paramsOf(catalogHref(query)))).toEqual(query);
  });

  it("ignores an unknown value and loses to an explicit param", () => {
    expect(catalogQueryFrom({ filtro: "todos" })).toMatchObject({
      photo: undefined,
      category: undefined,
    });
    expect(
      catalogQueryFrom({ filtro: "sin-categoria", categoria: "escritura" })
        .category,
    ).toBe("escritura");
    expect(catalogQueryFrom({ filtro: "sin-foto", foto: "con" }).photo).toBe(
      "con",
    );
  });
});

const paramsOf = (href: string) =>
  Object.fromEntries(new URL(href, "http://x").searchParams);

describe("the products without a category", () => {
  it("cannot be confused with a category: its value is not a slug categorySlug can produce", () => {
    expect(categorySlug("Sin categoría")).toBe("sin-categoria");
    expect(NO_CATEGORY).not.toMatch(/^[a-z0-9-]+$/);
    expect(catalogQueryFrom({ categoria: "sin-categoria" }).category).toBe(
      "sin-categoria",
    );
    expect(catalogQueryFrom({ categoria: NO_CATEGORY }).category).toBe(
      NO_CATEGORY,
    );
  });
});

describe("Visibles", () => {
  const query = (params: Record<string, string>) => catalogQueryFrom(params);

  it("clears every filter, the search and the unlisted view, and keeps the order and the page size", () => {
    expect(
      catalogHref(
        visibleQuery(
          query({
            q: "bic",
            categoria: "escritura",
            foto: "sin",
            oferta: "si",
            agotado: "no",
            revisar: "si",
            estado: "no-listados",
            orden: "-price",
            "por-pagina": "30",
            pagina: "4",
          }),
        ),
      ),
    ).toBe("/admin/catalogo?orden=-price&por-pagina=30");
  });

  it("is the current view only when no filter at all is set", () => {
    expect(isVisibleView(query({}))).toBe(true);
    expect(isVisibleView(query({ pagina: "2", orden: "name" }))).toBe(true);
    const filtered: Record<string, string>[] = [
      { q: "bic" },
      { categoria: "escritura" },
      { categoria: NO_CATEGORY },
      { foto: "sin" },
      { oferta: "no" },
      { agotado: "si" },
      { revisar: "si" },
      { estado: "no-listados" },
    ];
    for (const params of filtered) {
      expect(isVisibleView(query(params))).toBe(false);
    }
  });
});

describe("the quick filters", () => {
  const pill = (id: string) => PILLS.find((candidate) => candidate.id === id)!;
  const query = (params: Record<string, string>) => catalogQueryFrom(params);

  it("add their condition to the current filters and start at the first page", () => {
    const next = pillQuery(
      query({ q: "bic", categoria: "escritura", agotado: "si", pagina: "4" }),
      pill("sin-foto"),
    );
    expect(catalogHref(next)).toBe(
      "/admin/catalogo?q=bic&categoria=escritura&foto=sin&agotado=si",
    );
  });

  it("take their condition away, and only theirs, when it is on", () => {
    const current = query({ q: "bic", foto: "sin", oferta: "si" });
    expect(pillIsActive(current, pill("sin-foto"))).toBe(true);
    expect(catalogHref(pillQuery(current, pill("sin-foto")))).toBe(
      "/admin/catalogo?q=bic&oferta=si",
    );
  });

  it("are on exactly when their param is set, so a header filter turns them on", () => {
    expect(pillIsActive(query({ foto: "sin" }), pill("sin-foto"))).toBe(true);
    expect(pillIsActive(query({ foto: "con" }), pill("sin-foto"))).toBe(false);
    expect(pillIsActive(query({ oferta: "no" }), pill("oferta"))).toBe(false);
    expect(
      pillIsActive(query({ categoria: NO_CATEGORY }), pill("sin-categoria")),
    ).toBe(true);
    expect(pillIsActive(query({ revisar: "si" }), pill("revisar"))).toBe(true);
    expect(pillIsActive(query({ filtro: "oferta" }), pill("oferta"))).toBe(
      true,
    );
  });

  it("replace a different value of the same filter", () => {
    expect(
      catalogHref(pillQuery(query({ foto: "con" }), pill("sin-foto"))),
    ).toBe("/admin/catalogo?foto=sin");
  });

  it("leave the unlisted view for the visible one", () => {
    expect(
      catalogHref(pillQuery(query({ estado: "no-listados" }), pill("oferta"))),
    ).toBe("/admin/catalogo?oferta=si");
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
          sale: "si",
          unlisted: false,
          page: 2,
          pageSize: 5,
          preferredPageSize: 5,
        },
        "41210",
      ),
    ).toBe(
      "/admin/catalogo?q=bic&oferta=si&por-pagina=5&pagina=2&producto=41210",
    );
  });

  it("writes every filter and reads it back", () => {
    const query = catalogQueryFrom({
      q: "bic",
      categoria: NO_CATEGORY,
      foto: "con",
      oferta: "no",
      agotado: "no",
      revisar: "si",
      novedades: "si",
      orden: "name",
      pagina: "2",
    });
    const href = catalogHref(query);
    expect(href).toBe(
      "/admin/catalogo?q=bic&categoria=_sin&foto=con&oferta=no&agotado=no&revisar=si&novedades=si&orden=name&por-pagina=5&pagina=2",
    );
    expect(catalogQueryFrom(paramsOf(href))).toEqual(query);
  });
});

it("productFrom reads the code or nothing", () => {
  expect(productFrom({ producto: " 41210 " })).toBe("41210");
  expect(productFrom({ producto: "" })).toBeUndefined();
  expect(productFrom({ producto: ["a", "b"] })).toBeUndefined();
});
