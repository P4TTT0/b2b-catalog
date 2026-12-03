import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getCatalogSample, getNews, getOffers } from "./home";

const db = vi.hoisted(() => ({ client: {} as Record<string, unknown> }));
vi.mock("next/cache", () => ({ io: async () => {} }));
vi.mock("./supabase", () => ({
  getClient: () => db.client,
  getCatalogClient: async () => db.client,
}));

const row = (code: string, discount_percent: number | null = null) => ({
  code,
  name: `Producto ${code}`,
  min_quantity: 12,
  step: 12,
  is_sold_out: false,
  new_until: "2099-01-01",
  discount_percent,
  category: { slug: "escolar", name: "Escolar", icon: "tag", accent: "sky" },
  variants: [],
  product_images: [],
  product_prices: null,
});

type Result = { data: unknown; error: unknown };

// Every builder method returns the builder, which resolves to the result when awaited.
function query(result: Result) {
  const builder: Record<string, unknown> = {
    then: (resolve: (value: Result) => void) => resolve(result),
  };
  for (const method of [
    "select",
    "eq",
    "gte",
    "order",
    "limit",
    "not",
    "is",
    "or",
    "overrideTypes",
  ])
    builder[method] = vi.fn(() => builder);
  return builder;
}

function mockClient(products: Result) {
  const productsQuery = query(products);
  db.client = {
    productsQuery,
    from: vi.fn(() => productsQuery),
    storage: {
      from: () => ({ getPublicUrl: () => ({ data: { publicUrl: "" } }) }),
    },
  };
}

const failure = { data: null, error: new Error("boom") };

const productsQuery = () =>
  db.client.productsQuery as Record<string, ReturnType<typeof vi.fn>>;

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
});

describe("getNews", () => {
  it("returns the products with the novedad badge and their category", async () => {
    mockClient({ data: [row("AA-1")], error: null });
    expect(await getNews()).toMatchObject([
      { code: "AA-1", badge: "nuevo", category: { slug: "escolar" } },
    ]);
  });

  it("keeps products whose new_until is today or later in Argentina, capped at 12", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-10T01:00:00Z"));
    mockClient({ data: [row("AA-1")], error: null });
    await getNews();
    expect(productsQuery().gte).toHaveBeenCalledWith("new_until", "2026-11-09");
    expect(productsQuery().limit).toHaveBeenCalledWith(12);
  });

  it("shows a news product on sale as an offer, with its percent", async () => {
    mockClient({ data: [row("AA-1", 19)], error: null });
    expect(await getNews()).toMatchObject([
      { code: "AA-1", badge: "oferta", discountPercent: 19 },
    ]);
  });

  it("asks only for active products", async () => {
    mockClient({ data: [row("AA-1")], error: null });
    await getNews();
    expect(productsQuery().eq).toHaveBeenCalledWith("is_active", true);
  });

  it("returns an empty rail when the query fails", async () => {
    mockClient(failure);
    expect(await getNews()).toEqual([]);
  });
});

describe("getOffers", () => {
  it("asks for the 12 products on sale with the biggest discount first", async () => {
    mockClient({ data: [row("AA-1", 25)], error: null });
    await getOffers();
    expect(productsQuery().not).toHaveBeenCalledWith(
      "discount_percent",
      "is",
      null,
    );
    expect(productsQuery().order.mock.calls).toEqual([
      ["discount_percent", { ascending: false }],
      ["code"],
    ]);
    expect(productsQuery().limit).toHaveBeenCalledWith(12);
  });

  it("returns the products with the oferta badge and their percent", async () => {
    mockClient({ data: [row("AA-1", 25), row("BB-2", 19)], error: null });
    const offers = await getOffers();
    expect(offers.map((o) => [o.code, o.badge, o.discountPercent])).toEqual([
      ["AA-1", "oferta", 25],
      ["BB-2", "oferta", 19],
    ]);
  });

  it("asks only for active products", async () => {
    mockClient({ data: [row("AA-1", 25)], error: null });
    await getOffers();
    expect(productsQuery().eq).toHaveBeenCalledWith("is_active", true);
  });

  it("returns an empty rail when the query fails", async () => {
    mockClient(failure);
    expect(await getOffers()).toEqual([]);
  });
});

describe("getCatalogSample", () => {
  it("asks for 12 active products with a photo", async () => {
    const twelve = Array.from({ length: 12 }, (_, i) => row(`AA-${i}`));
    mockClient({ data: twelve, error: null });
    expect(await getCatalogSample()).toHaveLength(12);
    expect(productsQuery().eq).toHaveBeenCalledWith("is_active", true);
    expect(productsQuery().not).toHaveBeenCalledWith(
      "product_images",
      "is",
      null,
    );
    expect(productsQuery().limit).toHaveBeenCalledWith(12);
    expect(productsQuery().is).not.toHaveBeenCalledWith("product_images", null);
  });

  it("leaves out the news and the offers", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-10T01:00:00Z"));
    mockClient({ data: [row("AA-1")], error: null });
    await getCatalogSample();
    expect(productsQuery().is).toHaveBeenCalledWith("discount_percent", null);
    expect(productsQuery().or).toHaveBeenCalledWith(
      "new_until.is.null,new_until.lt.2026-11-09",
    );
  });

  it("fills the rail with products without a photo, after those with one", async () => {
    mockClient({ data: [row("AA-1")], error: null });
    expect(await getCatalogSample()).toHaveLength(2);
    expect(productsQuery().is).toHaveBeenCalledWith("product_images", null);
    expect(productsQuery().limit.mock.calls).toEqual([[12], [11]]);
  });

  it("returns an empty rail when the query fails", async () => {
    mockClient(failure);
    expect(await getCatalogSample()).toEqual([]);
  });
});
