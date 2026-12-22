import { cleanup, render, screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { ActionHintProvider } from "@/ui/ActionHint";

import { NO_CATEGORY } from "./catalogQuery";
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
  expect(pill.getAttribute("href")).toBe("/admin/catalogo?novedades=si");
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
  novedades: 0,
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

async function pills(params: Record<string, string>, counts?: object) {
  if (counts) {
    vi.mocked(getCatalogPage).mockResolvedValueOnce({
      rows: [],
      total: 0,
      categories: [],
      counts,
    } as never);
  }
  render(
    <CatalogLoadingProvider>
      <ActionHintProvider>
        {await CatalogPanel({ searchParams: Promise.resolve(params) })}
      </ActionHintProvider>
    </CatalogLoadingProvider>,
  );
  const nav = screen.getByRole("navigation", { name: "Filtros" });
  return (name: RegExp) => within(nav).getByRole("link", { name });
}

test("the pills are Visibles, the quick filters with their counts, and No listados; Agotados is not one", async () => {
  const pill = await pills(
    {},
    {
      ...counts,
      visible: 20,
      "sin-foto": 4,
      revisar: 2,
      novedades: 4,
      oferta: 9,
      "sin-categoria": 1,
    },
  );

  expect(
    within(screen.getByRole("navigation", { name: "Filtros" }))
      .getAllByRole("link")
      .map((link) => link.textContent),
  ).toEqual([
    "Visibles20",
    "Sin foto4",
    "Para revisar2",
    "Novedades4",
    "En oferta9",
    "Sin categoría1",
    "No listados0",
  ]);
  expect(pill(/Visibles/).getAttribute("href")).toBe("/admin/catalogo");
});

test("a pill adds its condition to the filters in the address and starts at page 1", async () => {
  const pill = await pills({
    q: "bic",
    categoria: "escritura",
    agotado: "si",
    pagina: "3",
    "por-pagina": "30",
  });

  expect(pill(/Sin foto/).getAttribute("href")).toBe(
    "/admin/catalogo?q=bic&categoria=escritura&foto=sin&agotado=si&por-pagina=30",
  );
});

test("a pill is on when its param is set, wherever it came from, and a click takes only its condition away", async () => {
  const pill = await pills({ foto: "sin", oferta: "no", q: "bic" });

  const sinFoto = pill(/Sin foto/);
  expect(sinFoto.getAttribute("aria-current")).toBe("page");
  expect(sinFoto.getAttribute("href")).toBe("/admin/catalogo?q=bic&oferta=no");
  // "Sin oferta" is a header filter, not the pill's condition.
  expect(pill(/En oferta/).getAttribute("aria-current")).toBeNull();
});

test("an old ?filtro= link turns its pill on", async () => {
  const pill = await pills({ filtro: "oferta" });

  expect(pill(/En oferta/).getAttribute("aria-current")).toBe("page");
  expect(pill(/En oferta/).getAttribute("href")).toBe("/admin/catalogo");
});

test("Sin categoría is the category filter", async () => {
  const pill = await pills({ categoria: NO_CATEGORY, foto: "sin" });

  expect(pill(/Sin categoría/).getAttribute("aria-current")).toBe("page");
  expect(pill(/Sin categoría/).getAttribute("href")).toBe(
    "/admin/catalogo?foto=sin",
  );
});

test("Visibles is on only with no filter, and a click clears every filter and the unlisted view", async () => {
  const plain = await pills({});
  expect(plain(/Visibles/).getAttribute("aria-current")).toBe("page");
  cleanup();

  const pill = await pills({
    q: "bic",
    foto: "sin",
    categoria: "escritura",
    orden: "name",
  });
  expect(pill(/Visibles/).getAttribute("aria-current")).toBeNull();
  expect(pill(/Visibles/).getAttribute("href")).toBe(
    "/admin/catalogo?orden=name",
  );
  cleanup();

  const unlisted = await pills({ estado: "no-listados" });
  expect(unlisted(/Visibles/).getAttribute("aria-current")).toBeNull();
  expect(unlisted(/Visibles/).getAttribute("href")).toBe("/admin/catalogo");
});

test("No listados leaves the other filters out of the view but keeps the search", async () => {
  const pill = await pills({ q: "bic", foto: "sin" });

  expect(pill(/No listados/).getAttribute("href")).toBe(
    "/admin/catalogo?q=bic&foto=sin&estado=no-listados",
  );
});
