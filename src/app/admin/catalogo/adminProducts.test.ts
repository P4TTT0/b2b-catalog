import { beforeEach, describe, expect, it, vi } from "vitest";

import { categorySlug } from "./categorySlug";
import { getCatalogPage } from "./adminProducts";
import {
  catalogQueryFrom,
  NO_CATEGORY,
  type CatalogQuery,
} from "./catalogQuery";

type Call = [string, ...unknown[]];
const db = vi.hoisted(() => ({
  queries: [] as Call[][],
  // The listing answers as PostgREST does for a page past the last one.
  pastTheEnd: false,
}));

// A fake session client: every `from` is a query builder that records its calls and answers with a count of 7.
vi.mock("@/auth/sessionClient", () => ({
  createSessionClient: async () => ({
    from: () => {
      const calls: Call[] = [];
      db.queries.push(calls);
      const isListing = db.queries.length === 1;
      const builder: object = new Proxy(
        {},
        {
          get: (_, name: string) =>
            name === "then"
              ? (resolve: (value: unknown) => void) =>
                  resolve(
                    isListing && db.pastTheEnd
                      ? { data: null, count: null, error: { code: "PGRST103" } }
                      : { data: [], count: 7, error: null },
                  )
              : (...args: unknown[]) => {
                  calls.push([name, ...args]);
                  return builder;
                },
        },
      );
      return builder;
    },
  }),
}));
vi.mock("@/catalog/categories", () => ({
  getCategoryTree: async () => [
    {
      id: "c-escritura",
      slug: "escritura",
      name: "Escritura",
      children: [{ id: "c-biromes", slug: "biromes", name: "Biromes" }],
    },
  ],
}));
vi.mock("next/cache", () => ({ io: async () => {} }));
vi.mock("@/catalog/argentinaToday", () => ({
  argentinaToday: () => "2026-11-11",
}));

const headOf = (calls: Call[]) =>
  (calls[0]![2] as { head: boolean } | undefined)?.head;

// What each query filters on, without the select and the ordering.
const filtersOf = (calls: Call[]) =>
  calls.filter(([name]) =>
    ["eq", "is", "not", "in", "ilike", "gte"].includes(name),
  );

async function run(params: Record<string, string>) {
  db.queries.length = 0;
  const query: CatalogQuery = catalogQueryFrom(params);
  const page = await getCatalogPage(query);
  const [listing, visible, unlisted, ...pills] = db.queries;
  return { page, listing, visible, unlisted, pills };
}

beforeEach(() => {
  db.queries.length = 0;
  db.pastTheEnd = false;
});

describe("getCatalogPage narrowing", () => {
  it("starts from what the site shows", async () => {
    const { listing } = await run({});
    expect(filtersOf(listing)).toEqual([["eq", "is_active", true]]);
  });

  it("keeps the products without a category apart: listed, and never visible", async () => {
    const { listing } = await run({ categoria: NO_CATEGORY });
    expect(filtersOf(listing)).toEqual([
      ["eq", "is_listed", true],
      ["is", "category_id", null],
    ]);
  });

  it("a real category called Sin categoría is a category, not the products without one", async () => {
    expect(categorySlug("Sin categoría")).not.toBe(NO_CATEGORY);
    const { listing } = await run({ categoria: categorySlug("Sin categoría") });
    expect(filtersOf(listing)).toEqual([["eq", "is_active", true]]);
  });

  it("a category includes its subcategories, a subcategory only itself", async () => {
    expect(
      filtersOf((await run({ categoria: "escritura" })).listing),
    ).toContainEqual(["in", "category_id", ["c-escritura", "c-biromes"]]);
    expect(
      filtersOf((await run({ categoria: "biromes" })).listing),
    ).toContainEqual(["in", "category_id", ["c-biromes"]]);
    expect(filtersOf((await run({ categoria: "no-existe" })).listing)).toEqual([
      ["eq", "is_active", true],
    ]);
  });

  it.each([
    [{ foto: "sin" }, ["is", "product_images", null]],
    [{ foto: "con" }, ["not", "product_images", "is", null]],
    [{ oferta: "si" }, ["not", "discount_percent", "is", null]],
    [{ oferta: "no" }, ["is", "discount_percent", null]],
    [{ agotado: "si" }, ["eq", "sold_out", true]],
    [{ agotado: "no" }, ["eq", "sold_out", false]],
    [{ revisar: "si" }, ["not", "product_reviews", "is", null]],
  ])("%j narrows the list", async (params, filter) => {
    const { listing } = await run(params);
    expect(filtersOf(listing)).toContainEqual(filter);
  });

  it("Novedades lists the visible products that are new through today or later", async () => {
    const { listing } = await run({ novedades: "si" });
    expect(filtersOf(listing)).toEqual([
      ["eq", "is_active", true],
      ["gte", "new_until", "2026-11-11"],
    ]);
  });

  it("combines the filters", async () => {
    const { listing } = await run({
      q: "birome azul",
      categoria: "biromes",
      foto: "sin",
      agotado: "no",
    });
    expect(filtersOf(listing)).toEqual([
      ["ilike", "search_text", "%birome%"],
      ["ilike", "search_text", "%azul%"],
      ["eq", "is_active", true],
      ["in", "category_id", ["c-biromes"]],
      ["is", "product_images", null],
      ["eq", "sold_out", false],
    ]);
  });

  it("the old ?filtro= links narrow like the filters they became", async () => {
    const legacy = await run({ filtro: "agotados" });
    const current = await run({ agotado: "si" });
    expect(filtersOf(legacy.listing)).toEqual(filtersOf(current.listing));
  });
});

describe("getCatalogPage counters", () => {
  it("the page asks for the rows and every counter, and the total is the view's", async () => {
    const { page, listing, visible, unlisted, pills } = await run({});
    expect(headOf(listing)).toBe(false);
    for (const counter of [visible, unlisted, ...pills]) {
      expect(headOf(counter)).toBe(true);
    }
    // The total is the listing's own count: no query of its own.
    expect(db.queries).toHaveLength(8);
    expect(page.total).toBe(7);
    expect(Object.keys(page.counts).sort()).toEqual([
      "novedades",
      "oferta",
      "revisar",
      "sin-categoria",
      "sin-foto",
      "unlisted",
      "visible",
    ]);
  });

  it("a page past the last one still gets the total of the view", async () => {
    db.pastTheEnd = true;
    const { page } = await run({ foto: "sin" });
    expect(page.rows).toEqual([]);
    expect(page.total).toBe(7);
    expect(db.queries).toHaveLength(9);
  });

  it("each pill counts the rows of the current filters plus its own condition", async () => {
    const { pills } = await run({
      q: "bic",
      categoria: "escritura",
      agotado: "si",
    });
    // The order the filters are applied in does not matter.
    const [sinFoto, revisar, novedades, oferta, sinCategoria] = pills.map(
      (pill) =>
        filtersOf(pill)
          .map((filter) => JSON.stringify(filter))
          .sort(),
    );
    const sorted = (filters: unknown[]) =>
      filters.map((filter) => JSON.stringify(filter)).sort();
    const current = [
      ["ilike", "search_text", "%bic%"],
      ["eq", "is_active", true],
      ["in", "category_id", ["c-escritura", "c-biromes"]],
      ["eq", "sold_out", true],
    ];
    expect(sinFoto).toEqual(
      sorted([...current, ["is", "product_images", null]]),
    );
    expect(revisar).toEqual(
      sorted([...current, ["not", "product_reviews", "is", null]]),
    );
    expect(novedades).toEqual(
      sorted([...current, ["gte", "new_until", "2026-11-11"]]),
    );
    expect(oferta).toEqual(
      sorted([...current, ["not", "discount_percent", "is", null]]),
    );
    // Its condition replaces the category: the products without one are listed, not visible.
    expect(sinCategoria).toEqual(
      sorted([
        ["ilike", "search_text", "%bic%"],
        ["eq", "is_listed", true],
        ["is", "category_id", null],
        ["eq", "sold_out", true],
      ]),
    );
  });

  it("Visibles counts the products the site shows with no filter, and No listados only follows the search", async () => {
    const { visible, unlisted } = await run({
      q: "bic",
      categoria: NO_CATEGORY,
      foto: "sin",
    });
    expect(filtersOf(visible)).toEqual([["eq", "is_active", true]]);
    expect(filtersOf(unlisted)).toEqual([
      ["ilike", "search_text", "%bic%"],
      ["eq", "is_listed", false],
    ]);
  });

  it("the unlisted view ignores the other filters", async () => {
    const { listing } = await run({
      estado: "no-listados",
      q: "bic",
      foto: "sin",
      agotado: "si",
    });
    const expected = [
      ["ilike", "search_text", "%bic%"],
      ["eq", "is_listed", false],
    ];
    expect(filtersOf(listing)).toEqual(expected);
  });
});
