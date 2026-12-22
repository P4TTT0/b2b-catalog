import { describe, expect, it } from "vitest";

import { toProduct, toProductDetail, type ProductRow } from "./products";

const row: ProductRow = {
  code: "CU-0412",
  name: "Cuaderno A4",
  description: null,
  category_id: "c1",
  min_quantity: 12,
  step: 12,
  is_sold_out: false,
  new_until: null,
  discount_percent: null,
  category: {
    slug: "cuadernos",
    name: "Cuadernos",
    icon: "tag",
    accent: "sky",
    parent: null,
  },
  variants: [],
  product_images: [],
  product_prices: null,
};

const urlOf = (path: string) => `/img/${path}`;
const today = "2026-11-04";

const product = (changes: Partial<ProductRow>) =>
  toProduct({ ...row, ...changes }, today, urlOf);
const detail = (changes: Partial<ProductRow>) =>
  toProductDetail({ ...row, ...changes }, today, urlOf);

const variant = (name: string, soldOut: boolean, position = 1) => ({
  name,
  is_sold_out: soldOut,
  position,
});

describe("toProduct", () => {
  it("links to the lowercased code and carries its category", () => {
    expect(product({})).toMatchObject({
      href: "/productos/cu-0412",
      category: {
        slug: "cuadernos",
        name: "Cuadernos",
        icon: "tag",
        accent: "sky",
      },
    });
  });

  it("uses the first image by position", () => {
    const product_images = [
      { path: "CU-0412/2.jpg", position: 2 },
      { path: "CU-0412/1.jpg", position: 1 },
    ];
    expect(product({ product_images }).imageUrl).toBe("/img/CU-0412/1.jpg");
  });

  it("is new until new_until, inclusive", () => {
    expect(product({ new_until: "2026-11-04" }).badge).toBe("nuevo");
    expect(product({ new_until: "2026-11-03" }).badge).toBeUndefined();
  });

  it("shows the offer badge and percent for a product on sale", () => {
    expect(product({ discount_percent: 19 })).toMatchObject({
      badge: "oferta",
      discountPercent: 19,
    });
  });

  it("prefers the offer over new when a product is both", () => {
    expect(
      product({ discount_percent: 19, new_until: "2026-11-04" }).badge,
    ).toBe("oferta");
  });

  it("is sold out when all its variants are", () => {
    const variants = [variant("Rojo", true), variant("Verde", true)];
    expect(product({ variants }).soldOut).toBe(true);
  });

  it("is available when only some variants are sold out", () => {
    const variants = [variant("Rojo", true), variant("Verde", false)];
    expect(product({ variants }).soldOut).toBe(false);
  });

  it("uses its own flag when it has no variants", () => {
    expect(product({ is_sold_out: true }).soldOut).toBe(true);
  });

  it("ignores its own flag when variants decide", () => {
    const variants = [variant("Rojo", false)];
    expect(product({ is_sold_out: true, variants }).soldOut).toBe(false);
  });

  it("leaves prices out when there is no price row", () => {
    const { price, salePrice } = product({});
    expect(price).toBeUndefined();
    expect(salePrice).toBeUndefined();
  });

  it("maps the price and the sale price", () => {
    const product_prices = { price: 1000, active_sale_price: 804 };
    expect(product({ product_prices })).toMatchObject({
      price: 1000,
      salePrice: 804,
    });
  });
});

describe("a product in a subcategory", () => {
  const parent = {
    slug: "escolar",
    name: "Escolar",
    icon: "backpack",
    accent: "yellow",
  } as const;
  const category = {
    slug: "mochilas",
    name: "Mochilas",
    icon: "tag",
    accent: "sky",
    parent,
  } as const;

  it("shows its top-level category everywhere", () => {
    expect(product({ category }).category).toEqual(parent);
  });

  it("names the subcategory on the product page only", () => {
    expect(product({ category })).not.toHaveProperty("subcategory");
    expect(detail({ category }).subcategory).toEqual({
      slug: "mochilas",
      name: "Mochilas",
    });
    expect(detail({}).subcategory).toBeUndefined();
  });
});

describe("toProductDetail", () => {
  it("orders photos by position", () => {
    const product_images = [
      { path: "CU-0412/2.jpg", position: 2 },
      { path: "CU-0412/1.jpg", position: 1 },
    ];
    expect(detail({ product_images }).imageUrls).toEqual([
      "/img/CU-0412/1.jpg",
      "/img/CU-0412/2.jpg",
    ]);
  });

  it("orders variants by position", () => {
    const variants = [variant("Verde", true, 2), variant("Rojo", false, 1)];
    expect(detail({ variants }).variants).toEqual([
      { name: "Rojo", soldOut: false },
      { name: "Verde", soldOut: true },
    ]);
  });
});
