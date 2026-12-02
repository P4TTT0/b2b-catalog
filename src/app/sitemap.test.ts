import { afterEach, beforeEach, expect, test, vi } from "vitest";

import sitemap from "./sitemap";

const db = vi.hoisted(() => ({ pages: [] as { code: string }[][] }));

vi.mock("@/catalog/categories", () => ({
  getCategoryTree: async () => [
    { slug: "escolar", children: [{ slug: "cuadernos" }] },
    { slug: "oficina", children: [] },
  ],
}));

// Each awaited query answers the page its range asks for.
vi.mock("@/catalog/supabase", () => ({
  getClient: () => {
    let from = 0;
    const builder: Record<string, unknown> = {
      then: (resolve: (value: unknown) => void) =>
        resolve({
          data: (db.pages[from / 1000] ?? []).map((row) => ({
            ...row,
            updated_at: "2026-11-30T12:00:00Z",
          })),
          error: null,
        }),
    };
    for (const method of ["from", "select", "eq", "order", "returns"])
      builder[method] = () => builder;
    builder.range = (start: number) => {
      from = start;
      return builder;
    };
    return builder;
  },
}));

beforeEach(() => vi.stubEnv("SITE_URL", "https://lionel.example/"));
afterEach(() => vi.unstubAllEnvs());

test("lists the home, the catalog, every category and subcategory, and each visible product", async () => {
  db.pages = [[{ code: "AG-2705" }]];

  expect(await sitemap()).toEqual([
    { url: "https://lionel.example/" },
    { url: "https://lionel.example/categorias" },
    { url: "https://lionel.example/categorias/escolar" },
    { url: "https://lionel.example/categorias/cuadernos" },
    { url: "https://lionel.example/categorias/oficina" },
    {
      url: "https://lionel.example/productos/ag-2705",
      lastModified: "2026-11-30T12:00:00Z",
    },
  ]);
});

test("encodes a code that would break the XML or the URL", async () => {
  db.pages = [[{ code: "L&B 2/A" }]];

  const urls = (await sitemap()).map(({ url }) => url);
  expect(urls).toContain("https://lionel.example/productos/l%26b%202%2Fa");
});

test("reads past the API's 1000-row limit", async () => {
  db.pages = [
    Array.from({ length: 1000 }, (_, i) => ({ code: `A${i}` })),
    [{ code: "B1" }],
  ];

  const products = (await sitemap()).filter(({ url }) =>
    url.includes("/productos/"),
  );
  expect(products).toHaveLength(1001);
});
