import { beforeEach, describe, expect, it, vi } from "vitest";

import { buildCategoryTree } from "./categoryTree";
import { countProducts, getListing, getSuggestions } from "./products";

const db = vi.hoisted(() => ({
  calls: [] as [string, ...unknown[]][],
}));

// A query builder that records each call and, when awaited, answers with an empty page of 3 matches.
vi.mock("./supabase", () => {
  const builder: object = new Proxy(
    {},
    {
      get: (_, name: string) =>
        name === "then"
          ? (resolve: (value: unknown) => void) =>
              resolve({ data: [], count: 3, error: null })
          : (...args: unknown[]) => {
              db.calls.push([name, ...args]);
              return builder;
            },
    },
  );
  return { getCatalogClient: async () => ({ from: () => builder }) };
});
vi.mock("next/cache", () => ({ io: async () => {} }));
vi.mock("./argentinaToday", () => ({ argentinaToday: () => "2026-11-11" }));
vi.mock("./categories", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./categories")>()),
  getCategoryTree: async () =>
    buildCategoryTree([
      {
        id: "1",
        slug: "escolar",
        name: "Escolar",
        icon: "tag",
        accent: "sky",
        parent_id: null,
      },
      {
        id: "2",
        slug: "arte",
        name: "Arte",
        icon: "tag",
        accent: "sky",
        parent_id: null,
      },
      {
        id: "3",
        slug: "mochilas",
        name: "Mochilas",
        icon: "tag",
        accent: "sky",
        parent_id: "1",
      },
      {
        id: "4",
        slug: "cartucheras",
        name: "Cartucheras",
        icon: "tag",
        accent: "sky",
        parent_id: "1",
      },
    ]),
}));

const none = { offers: false, news: false };
const filtersApplied = () =>
  db.calls.filter(([name]) => ["in", "not", "gte", "ilike"].includes(name));

beforeEach(() => {
  db.calls.length = 0;
});

describe("the filters of a listing", () => {
  it("a category includes the products of its subcategories", async () => {
    await getListing({ slug: "escolar", sort: "nombre", page: 1, ...none });

    expect(filtersApplied()).toEqual([["in", "category_id", ["1", "3", "4"]]]);
  });

  it("a subcategory excludes its siblings and its parent", async () => {
    await getListing({ slug: "mochilas", sort: "nombre", page: 1, ...none });

    expect(filtersApplied()).toEqual([["in", "category_id", ["3"]]]);
  });

  it("the whole catalog has no category filter", async () => {
    await getListing({ sort: "nombre", page: 1, ...none });

    expect(filtersApplied()).toEqual([]);
  });

  it("offers and news narrow the same query, so a product must be both", async () => {
    await getListing({
      sort: "nombre",
      page: 1,
      offers: true,
      news: true,
    });

    expect(filtersApplied()).toEqual([
      ["not", "discount_percent", "is", null],
      ["gte", "new_until", "2026-11-11"],
    ]);
  });

  it("a search matches each word anywhere in the name or the code, accents aside", async () => {
    await getListing({
      sort: "nombre",
      page: 1,
      q: "Lápices  colores",
      ...none,
    });

    expect(filtersApplied()).toEqual([
      ["ilike", "search_text", "%lapices%"],
      ["ilike", "search_text", "%colores%"],
    ]);
  });

  it("an unknown category is not found, without a product query", async () => {
    await expect(
      getListing({ slug: "nada", sort: "nombre", page: 1, ...none }),
    ).resolves.toBeNull();

    expect(db.calls).toEqual([]);
  });

  it("orders by what the client pays, cheapest first or last, unpriced products at the end", async () => {
    await getListing({ sort: "menor-precio", page: 1, ...none });
    await getListing({ sort: "mayor-precio", page: 1, ...none });

    const orders = db.calls.filter(
      ([name, column]) => name === "order" && column === "price_to_pay",
    );
    expect(orders).toEqual([
      ["order", "price_to_pay", { ascending: true, nullsFirst: false }],
      ["order", "price_to_pay", { ascending: false, nullsFirst: false }],
    ]);
  });
});

describe("the order of a search", () => {
  const orders = () =>
    db.calls.filter(([name]) => name === "order").map(([, column]) => column);
  const searchHeader = () =>
    db.calls.find(([name]) => name === "setHeader")?.slice(1);

  it("puts the best matches first in the relevance order, and sends the search for ranking them", async () => {
    await getListing({
      sort: "relevantes",
      page: 1,
      q: "Lápices  colores",
      ...none,
    });

    expect(searchHeader()).toEqual(["x-catalog-search", "lapices colores"]);
    expect(orders().slice(0, 2)).toEqual(["match_rank", "relevance"]);
  });

  it("keeps an order the client chose", async () => {
    await getListing({ sort: "nombre", page: 1, q: "lapices", ...none });

    expect(orders()).not.toContain("match_rank");
  });

  it("does not rank without a search", async () => {
    await getListing({ sort: "relevantes", page: 1, ...none });

    expect(searchHeader()).toBeUndefined();
    expect(orders()).not.toContain("match_rank");
  });

  it("puts the best matches first in the search panel's suggestions too", async () => {
    await getSuggestions("la", 5);

    expect(searchHeader()).toEqual(["x-catalog-search", "la"]);
    expect(orders().slice(0, 2)).toEqual(["match_rank", "relevance"]);
  });
});

describe("the visibility of a listing", () => {
  // The admin session also reads products that are not active, so the public queries must ask for active ones.
  const active = ["eq", "is_active", true];

  it("lists only active products, in the page, the count and the suggestions", async () => {
    await getListing({ sort: "nombre", page: 1, ...none });
    expect(db.calls).toContainEqual(active);

    db.calls.length = 0;
    await countProducts({ ...none });
    expect(db.calls).toContainEqual(active);

    db.calls.length = 0;
    await getSuggestions("la", 5);
    expect(db.calls).toContainEqual(active);
  });
});

describe("the name of a product", () => {
  it("reads the name the site shows, and sorts by it", async () => {
    await getListing({ sort: "nombre", page: 1, ...none });

    expect(db.calls).toContainEqual([
      "select",
      expect.stringContaining("name:shown_name"),
      expect.anything(),
    ]);
    expect(db.calls).toContainEqual([
      "order",
      "shown_name",
      { ascending: true },
    ]);
  });
});

describe("countProducts", () => {
  it("applies the same filters as the listing and counts without fetching rows", async () => {
    await expect(
      countProducts({ slug: "escolar", offers: true, news: true }),
    ).resolves.toBe(3);

    expect(filtersApplied()).toEqual([
      ["in", "category_id", ["1", "3", "4"]],
      ["not", "discount_percent", "is", null],
      ["gte", "new_until", "2026-11-11"],
    ]);
    expect(db.calls).toContainEqual([
      "select",
      "code",
      { count: "exact", head: true },
    ]);
  });

  it("is 0 for an unknown category, without a query", async () => {
    await expect(countProducts({ slug: "nada", ...none })).resolves.toBe(0);

    expect(db.calls).toEqual([]);
  });
});
