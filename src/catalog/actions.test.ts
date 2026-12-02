import { beforeEach, expect, test, vi } from "vitest";

import { countListing, featuredProducts, suggestProducts } from "./actions";
import { countProducts, getSuggestions } from "./products";

vi.mock("./products", () => ({
  countProducts: vi.fn().mockResolvedValue(4),
  getSuggestions: vi.fn().mockResolvedValue([]),
}));

beforeEach(() => {
  vi.mocked(countProducts).mockClear();
  vi.mocked(getSuggestions).mockClear();
});

test("counts with the category and switches it is given", async () => {
  await expect(
    countListing({ slug: "escolar", offers: true, news: false }),
  ).resolves.toBe(4);

  expect(countProducts).toHaveBeenCalledWith({
    slug: "escolar",
    offers: true,
    news: false,
  });
});

test("a switch that is not exactly true is off", async () => {
  await countListing({
    offers: "true",
    news: 1,
  } as unknown as Parameters<typeof countListing>[0]);

  expect(countProducts).toHaveBeenCalledWith({
    slug: undefined,
    offers: false,
    news: false,
  });
});

test.each([["x".repeat(101)], [42 as unknown as string]])(
  "a slug that is too long or not text counts nothing, without a query",
  async (slug) => {
    await expect(
      countListing({ slug, offers: false, news: false }),
    ).resolves.toBe(0);

    expect(countProducts).not.toHaveBeenCalled();
  },
);

test("a search that is not text is no search, and a long one is cut", async () => {
  await countListing({
    q: { evil: true },
    offers: false,
    news: false,
  } as unknown as Parameters<typeof countListing>[0]);
  expect(countProducts).toHaveBeenLastCalledWith(
    expect.objectContaining({ q: undefined }),
  );

  await countListing({ q: "a".repeat(500), offers: false, news: false });
  expect(vi.mocked(countProducts).mock.lastCall?.[0].q).toHaveLength(100);
});

test("suggestions search the trimmed text, and nothing without a word to search", async () => {
  await suggestProducts("  cuad ");
  expect(getSuggestions).toHaveBeenCalledWith("cuad", 5);

  for (const q of ["%%", { evil: true }]) {
    await expect(suggestProducts(q)).resolves.toEqual([]);
  }
  expect(getSuggestions).toHaveBeenCalledTimes(1);
});

test("the featured products are the first five that can be ordered", async () => {
  const product = (code: string, soldOut = false) => ({ code, soldOut });
  vi.mocked(getSuggestions).mockResolvedValueOnce([
    product("A", true),
    product("B"),
    product("C"),
    product("D", true),
    product("E"),
    product("F"),
    product("G"),
  ] as Awaited<ReturnType<typeof getSuggestions>>);

  const featured = await featuredProducts();

  expect(getSuggestions).toHaveBeenCalledWith(undefined, 12);
  expect(featured.map((p) => p.code)).toEqual(["B", "C", "E", "F", "G"]);
});
