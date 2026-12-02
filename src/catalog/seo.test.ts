import { afterEach, beforeEach, expect, test, vi } from "vitest";

import robots from "@/app/robots";

import type { ProductDetail } from "./products";
import { organizationData, productData, searchRobots } from "./seo";

beforeEach(() => vi.stubEnv("SITE_URL", "https://lionel.example"));
afterEach(() => vi.unstubAllEnvs());

const product: ProductDetail = {
  code: "AG-2705",
  name: "Agenda 2027",
  href: "/productos/ag-2705",
  category: { slug: "oficina", name: "Oficina", icon: "tag", accent: "sky" },
  subcategory: { slug: "agendas", name: "Agendas" },
  price: 8900,
  minQuantity: 12,
  step: 12,
  imageUrls: ["https://cdn.example/1.jpg"],
  variants: [],
};

test("product data never carries a price, even when the product read had one", () => {
  const data = productData(product);

  expect(data).toMatchObject({
    "@type": "Product",
    name: "Agenda 2027",
    sku: "AG-2705",
    category: "Agendas",
    url: "https://lionel.example/productos/ag-2705",
  });
  expect(data).not.toHaveProperty("offers");
  expect(JSON.stringify(data)).not.toContain("8900");
});

test("the company links its Instagram when the settings have one", () => {
  expect(
    organizationData({
      email: "a@example.com",
      phone: "11 5555 0000",
      minOrderNet: 1,
      instagram: "lionel",
    }),
  ).toMatchObject({
    url: "https://lionel.example",
    email: "a@example.com",
    sameAs: ["https://www.instagram.com/lionel/"],
  });
  expect(organizationData(null).sameAs).toBeUndefined();
});

test("a search is kept out of the index, a plain listing is not", () => {
  expect(searchRobots("cuaderno")).toEqual({ index: false, follow: true });
  expect(searchRobots(undefined)).toBeUndefined();
});

test("robots keeps the account, cart, orders, auth and admin out and points to the sitemap", () => {
  const { rules, sitemap } = robots();
  const [everyone] = [rules].flat();

  expect(everyone).toMatchObject({
    userAgent: "*",
    allow: "/",
    disallow: expect.arrayContaining([
      "/admin",
      "/ingresar",
      "/registro",
      "/pedido",
    ]),
  });
  expect(sitemap).toBe("https://lionel.example/sitemap.xml");
});

// A crawler with a group of its own ignores "*": the AI one must repeat every private path.
test("robots welcomes the AI assistants' crawlers by name, with the same private paths", () => {
  const [everyone, ai] = [robots().rules].flat();

  expect(ai.userAgent).toEqual(
    expect.arrayContaining([
      "GPTBot",
      "OAI-SearchBot",
      "ClaudeBot",
      "Claude-SearchBot",
      "PerplexityBot",
      "Google-Extended",
    ]),
  );
  expect(ai.allow).toBe("/");
  expect(ai.disallow).toEqual(everyone.disallow);
});
