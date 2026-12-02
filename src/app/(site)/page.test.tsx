import { act, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

import type { Product } from "@/catalog/product";

import HomePage from "./page";

const home = vi.hoisted(() => ({ getNews: vi.fn(), getOffers: vi.fn() }));
vi.mock("@/catalog/home", () => home);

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
