import { act, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

import type { Product } from "@/catalog/product";

import HomePage from "./page";

const home = vi.hoisted(() => ({
  getNews: vi.fn(),
  getOffers: vi.fn(),
  getCatalogSample: vi.fn(),
}));
vi.mock("@/catalog/home", () => home);
vi.mock("@/catalog/categories", () => ({
  getCategories: async () => [
    { slug: "escolar", name: "Escolar", icon: "tag", accent: "sky" },
    { slug: "oficina", name: "Oficina", icon: "pen", accent: "pink" },
  ],
}));

// jsdom has no matchMedia, which the home page's sketching reads on mount.
vi.stubGlobal("matchMedia", () => ({ matches: false }));

function products(prefix: string, count: number): Product[] {
  return Array.from({ length: count }, (_, i) => ({
    code: `${prefix}-${i}`,
    name: `${prefix} ${i}`,
    href: `/productos/${prefix}-${i}`,
    category: { slug: "escolar", name: "Escolar", icon: "tag", accent: "sky" },
    minQuantity: 12,
    step: 12,
  }));
}

beforeEach(() => {
  home.getNews.mockResolvedValue(products("Novedad", 3));
  home.getOffers.mockResolvedValue(products("Oferta", 2));
  home.getCatalogSample.mockResolvedValue(products("Catalogo", 4));
});

// The rails suspend until their promises resolve: act has to be awaited.
const renderHome = () =>
  act(async () => {
    render(<HomePage />);
  });

test("home page shows the hero and the news and offers from the catalog", async () => {
  await renderHome();

  screen.getByRole("heading", {
    level: 1,
    name: "Todo para tu librería, en un solo pedido.",
  });
  const news = await screen.findByRole("region", { name: "Novedades" });
  expect(within(news).getAllByRole("article")).toHaveLength(3);
  const offers = await screen.findByRole("region", { name: "Ofertas" });
  expect(within(offers).getAllByRole("article")).toHaveLength(2);
});

test("a rail with no products is not rendered", async () => {
  home.getNews.mockResolvedValue([]);
  await renderHome();

  await screen.findByRole("region", { name: "Ofertas" });
  expect(screen.queryByRole("region", { name: "Novedades" })).toBeNull();
});

test("without news the hero links only to the catalog", async () => {
  home.getNews.mockResolvedValue([]);
  await renderHome();

  const hero = screen.getByRole("heading", { level: 1 }).parentElement!;
  await within(hero).findByRole("link", { name: "Ver catálogo" });
  expect(
    within(hero).queryByRole("link", { name: "Ver novedades" }),
  ).toBeNull();
});

test("the hero shows the news button only once the news arrive", async () => {
  let resolveNews!: (news: Product[]) => void;
  home.getNews.mockReturnValue(
    new Promise((resolve) => (resolveNews = resolve)),
  );
  await renderHome();

  const hero = screen.getByRole("heading", { level: 1 }).parentElement!;
  within(hero).getByRole("link", { name: "Ver catálogo" });
  expect(
    within(hero).queryByRole("link", { name: "Ver novedades" }),
  ).toBeNull();

  await act(async () => resolveNews(products("Novedad", 3)));
  within(hero).getByRole("link", { name: "Ver novedades" });
});

test("with news and offers there is no catalog sample, and the categories close the page", async () => {
  await renderHome();

  await screen.findByRole("region", { name: "Ofertas" });
  expect(
    screen.queryByRole("region", { name: "Conocé nuestros productos" }),
  ).toBeNull();
  const categories = await screen.findByRole("region", {
    name: "Explorá el catálogo",
  });
  expect(
    within(categories)
      .getAllByRole("link")
      .map((link) => link.getAttribute("href")),
  ).toEqual(["/categorias/escolar", "/categorias/oficina"]);
});

test("a missing rail brings in a sample of the catalog", async () => {
  home.getOffers.mockResolvedValue([]);
  await renderHome();

  const sample = await screen.findByRole("region", {
    name: "Conocé nuestros productos",
  });
  expect(within(sample).getAllByRole("article")).toHaveLength(4);
  expect(
    within(sample)
      .getByRole("link", { name: "Ver catálogo" })
      .getAttribute("href"),
  ).toBe("/categorias");
});
