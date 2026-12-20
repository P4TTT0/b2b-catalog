import { beforeEach, expect, it, vi } from "vitest";

import { getCatalogPage } from "./adminProducts";

const db = vi.hoisted(() => ({
  queries: [] as [string, ...unknown[]][][],
}));

// Each from() starts a query builder that records its own calls and, when awaited, answers with an empty page.
vi.mock("@/auth/sessionClient", () => ({
  createSessionClient: async () => ({
    from: () => {
      const calls: [string, ...unknown[]][] = [];
      db.queries.push(calls);
      const builder: object = new Proxy(
        {},
        {
          get: (_, name: string) =>
            name === "then"
              ? (resolve: (value: unknown) => void) =>
                  resolve({ data: [], count: 0, error: null })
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
vi.mock("next/cache", () => ({ io: async () => {} }));
vi.mock("@/catalog/argentinaToday", () => ({
  argentinaToday: () => "2026-11-11",
}));
vi.mock("@/catalog/categories", () => ({ getCategoryTree: async () => [] }));

beforeEach(() => {
  db.queries.length = 0;
});

it("the Novedades view lists the visible products that are new through today or later", async () => {
  await getCatalogPage({
    filter: "novedades",
    unlisted: false,
    page: 1,
    pageSize: 5,
    preferredPageSize: 5,
  });

  const listing = db.queries.find((calls) =>
    calls.some(([name]) => name === "range"),
  );
  expect(listing).toContainEqual(["eq", "is_active", true]);
  expect(listing).toContainEqual(["gte", "new_until", "2026-11-11"]);
});
