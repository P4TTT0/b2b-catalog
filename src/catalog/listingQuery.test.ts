import { describe, expect, it } from "vitest";

import {
  activeFilterCount,
  filtersKey,
  hasFilters,
  listingFrom,
  listingHref,
  NEWS_HREF,
  OFFERS_HREF,
  NO_FILTERS,
  sortFrom,
  sortOptions,
} from "./listingQuery";

describe("sortFrom", () => {
  it.each([
    [undefined, "relevantes"],
    ["nuevos", "nuevos"],
    ["nombre", "nombre"],
    ["precio", "relevantes"],
    [["nombre", "nuevos"], "relevantes"],
  ])("reads ?orden=%j as %s", (orden, sort) => {
    expect(sortFrom(orden, false)).toBe(sort);
  });

  it.each(["menor-precio", "mayor-precio"])(
    "accepts %s only from someone who sees prices",
    (orden) => {
      expect(sortFrom(orden, true)).toBe(orden);
      expect(sortFrom(orden, false)).toBe("relevantes");
    },
  );
});

describe("sortOptions", () => {
  it("offers the price orders only to those who see prices", () => {
    const values = (prices: boolean) =>
      sortOptions(prices).map((option) => option.value);

    expect(values(false)).toEqual(["relevantes", "nuevos", "nombre"]);
    expect(values(true)).toEqual([
      "relevantes",
      "nuevos",
      "nombre",
      "menor-precio",
      "mayor-precio",
    ]);
  });
});

describe("listingFrom", () => {
  it("reads the switches only when they are 1", () => {
    expect(listingFrom({ ofertas: "1", novedades: "0" }, false)).toMatchObject({
      offers: true,
      news: false,
    });
    expect(listingFrom({}, false)).toMatchObject({
      offers: false,
      news: false,
    });
  });

  it("keeps a price order out of the query of a visitor", () => {
    expect(listingFrom({ orden: "menor-precio" }, false).sort).toBe(
      "relevantes",
    );
    expect(listingFrom({ orden: "menor-precio" }, true).sort).toBe(
      "menor-precio",
    );
  });

  it.each(["abc", "-3", "0", "Infinity", undefined])(
    "reads pagina=%s as page 1",
    (pagina) => {
      expect(listingFrom({ pagina }, false).page).toBe(1);
    },
  );

  it("reads the page number", () => {
    expect(listingFrom({ pagina: "3" }, false).page).toBe(3);
  });
});

describe("listingHref", () => {
  const base = {
    sort: "relevantes",
    offers: false,
    news: false,
    page: 1,
  } as const;

  it("leaves every default out of the URL", () => {
    expect(listingHref(base)).toBe("/categorias");
    expect(listingHref({ ...base, slug: "escolar" })).toBe(
      "/categorias/escolar",
    );
  });

  it("writes what differs from the defaults", () => {
    expect(
      listingHref({
        slug: "mochilas",
        sort: "mayor-precio",
        offers: true,
        news: true,
        page: 2,
      }),
    ).toBe(
      "/categorias/mochilas?orden=mayor-precio&ofertas=1&novedades=1&pagina=2",
    );
  });
});

describe("active filters", () => {
  const off = { slug: undefined, offers: false, news: false };

  it("counts the category and each switch, and nothing else", () => {
    expect(activeFilterCount(NO_FILTERS)).toBe(0);
    expect(hasFilters(NO_FILTERS)).toBe(false);
    expect(
      activeFilterCount({ slug: "escolar", offers: true, news: true }),
    ).toBe(3);
    expect(hasFilters({ ...off, news: true })).toBe(true);
  });

  it("tells drafts that list the same products from those that do not", () => {
    expect(filtersKey({ ...off, slug: "a" })).toBe(
      filtersKey({ ...off, slug: "a" }),
    );
    expect(filtersKey({ ...off, slug: "a" })).not.toBe(filtersKey(off));
    expect(filtersKey({ ...off, offers: true })).not.toBe(
      filtersKey({ ...off, news: true }),
    );
  });
});

describe("the search", () => {
  it("is read from ?q=, trimmed", () => {
    expect(listingFrom({ q: "  lápiz " }, false).q).toBe("lápiz");
    expect(listingFrom({ q: "  " }, false).q).toBeUndefined();
  });

  it("stays in the links, in the catalog or a category", () => {
    expect(
      listingHref({
        q: "lápiz",
        sort: "relevantes",
        offers: false,
        news: false,
        page: 2,
      }),
    ).toBe("/categorias?q=l%C3%A1piz&pagina=2");
    expect(
      listingHref({
        slug: "arte",
        q: "lápiz",
        sort: "relevantes",
        offers: false,
        news: false,
        page: 1,
      }),
    ).toBe("/categorias/arte?q=l%C3%A1piz");
  });

  it("is not an active filter, but tells listings apart", () => {
    const searched = { q: "lápiz", offers: false, news: false };
    expect(activeFilterCount(searched)).toBe(0);
    expect(filtersKey(searched)).not.toBe(
      filtersKey({ ...searched, q: "goma" }),
    );
  });
});

it("Novedades and Ofertas lead to the catalog with their switch on", () => {
  expect(NEWS_HREF).toBe("/categorias?novedades=1");
  expect(OFFERS_HREF).toBe("/categorias?ofertas=1");
});
