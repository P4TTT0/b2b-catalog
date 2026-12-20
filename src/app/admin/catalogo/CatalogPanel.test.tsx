import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { ActionHintProvider } from "@/ui/ActionHint";

import { CatalogLoadingProvider } from "./CatalogLoading";
import { CatalogPanel } from "./CatalogPanel";

vi.mock("./adminProducts", () => ({
  CATALOG_PAGE_SIZE: 25,
  getAdminProduct: vi.fn(),
  getCatalogPage: vi.fn(async () => ({
    rows: [],
    total: 0,
    categories: [],
    counts: {
      visible: 3,
      "sin-foto": 0,
      revisar: 0,
      agotados: 0,
      novedades: 4,
      oferta: 0,
      "sin-categoria": 0,
      unlisted: 7,
    },
  })),
}));
vi.mock("./categorias/adminCategories", () => ({
  getAdminCategories: vi.fn(async () => []),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("./CatalogToolbar", () => ({ CatalogToolbar: () => null }));
vi.mock("./ProductTable", () => ({ ProductTable: () => null }));
vi.mock("./ProductPanel", () => ({ ProductPanel: () => null }));

test("the unlisted pill is just 'No listados', and a hint says what it means", async () => {
  render(
    <CatalogLoadingProvider>
      <ActionHintProvider>
        {await CatalogPanel({ searchParams: Promise.resolve({}) })}
      </ActionHintProvider>
    </CatalogLoadingProvider>,
  );

  const pill = screen.getByRole("link", { name: /No listados/ });
  expect(pill.textContent).toBe("No listados7");
  expect(screen.queryByText(/No listados en el sistema de gestión/)).toBeNull();

  pill.focus();
  const tooltip = await screen.findByRole("tooltip");
  expect(tooltip.textContent).toBe(
    "Productos marcados como no listados en el sistema de gestión. No se ven en la tienda.",
  );
});

test("the Novedades pill shows how many products are new and opens their view", async () => {
  render(
    <CatalogLoadingProvider>
      <ActionHintProvider>
        {await CatalogPanel({ searchParams: Promise.resolve({}) })}
      </ActionHintProvider>
    </CatalogLoadingProvider>,
  );

  const pill = screen.getByRole("link", { name: /Novedades/ });
  expect(pill.textContent).toBe("Novedades4");
  expect(pill.getAttribute("href")).toBe("/admin/catalogo?filtro=novedades");
});

test("the active unlisted pill looks like any active pill and adds no text under the list", async () => {
  render(
    <CatalogLoadingProvider>
      <ActionHintProvider>
        {await CatalogPanel({
          searchParams: Promise.resolve({ estado: "no-listados" }),
        })}
      </ActionHintProvider>
    </CatalogLoadingProvider>,
  );

  const pill = screen.getByRole("link", { name: /No listados/ });
  expect(pill.getAttribute("aria-current")).toBe("page");
  expect(pill.className).toContain("bg-navy");
  expect(pill.className).not.toContain("border-dashed");
  expect(screen.queryByText(/El sistema de gestión no lista/)).toBeNull();
});
