import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { ActionHintProvider } from "@/ui/ActionHint";

import { CatalogLoadingProvider } from "./CatalogLoading";
import { getAdminProduct, getCatalogPage } from "./adminProducts";
import { CatalogPanel } from "./CatalogPanel";

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined }),
}));
vi.mock("./adminProducts", () => ({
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
const panel = vi.hoisted(() => vi.fn((props: unknown) => (void props, null)));
vi.mock("./ProductPanel", () => ({ ProductPanel: panel }));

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

const counts = {
  visible: 20,
  "sin-foto": 0,
  revisar: 0,
  agotados: 0,
  oferta: 0,
  "sin-categoria": 0,
  unlisted: 0,
};

// A page of three products with the products around it on the neighbouring pages.
async function openProduct(
  code: string,
  page: number,
  edges: { before?: string; after?: string },
) {
  vi.mocked(getCatalogPage).mockResolvedValueOnce({
    rows: ["A", "B", "C"].map((c) => ({ code: c })),
    before: edges.before ? { code: edges.before } : undefined,
    after: edges.after ? { code: edges.after } : undefined,
    total: 20,
    categories: [],
    counts,
  } as never);
  vi.mocked(getAdminProduct).mockResolvedValueOnce({ code } as never);
  panel.mockClear();
  render(
    <CatalogLoadingProvider>
      <ActionHintProvider>
        {await CatalogPanel({
          searchParams: Promise.resolve({
            pagina: String(page),
            producto: code,
          }),
        })}
      </ActionHintProvider>
    </CatalogLoadingProvider>,
  );
  return (panel.mock.calls[0]![0] as { neighbours: unknown }).neighbours;
}

test("inside a page the arrows go to the next and previous rows of the same page", async () => {
  expect(await openProduct("B", 2, { before: "Z", after: "D" })).toEqual({
    previousHref: "/admin/catalogo?por-pagina=5&pagina=2&producto=A",
    nextHref: "/admin/catalogo?por-pagina=5&pagina=2&producto=C",
  });
});

test("the first row of a page goes back to the last product of the page before, and the last forward to the next page", async () => {
  expect(await openProduct("A", 2, { before: "Z", after: "D" })).toMatchObject({
    previousHref: "/admin/catalogo?producto=Z",
  });
  expect(await openProduct("C", 2, { before: "Z", after: "D" })).toMatchObject({
    nextHref: "/admin/catalogo?por-pagina=5&pagina=3&producto=D",
  });
});

test("the very first and the very last product have no arrow in that direction", async () => {
  expect(await openProduct("A", 1, { after: "D" })).toEqual({
    previousHref: undefined,
    nextHref: "/admin/catalogo?producto=B",
  });
  expect(await openProduct("C", 7, { before: "Z" })).toEqual({
    previousHref: "/admin/catalogo?por-pagina=5&pagina=7&producto=B",
    nextHref: undefined,
  });
});
