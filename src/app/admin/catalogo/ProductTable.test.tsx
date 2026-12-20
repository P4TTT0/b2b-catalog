import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeAll, beforeEach, expect, test, vi } from "vitest";

import { assignCategory, markSoldOut, setSoldOut } from "./actions";
import { CatalogLoadingProvider } from "./CatalogLoading";
import type { AdminProductRow } from "./adminProducts";
import { uploadPhotos } from "./photoUpload";
import type { CatalogQuery } from "./catalogQuery";
import { ProductTable } from "./ProductTable";
import { ResultToaster } from "@/ui/ResultToast";

vi.mock("./actions", () => ({
  setSoldOut: vi.fn(),
  assignCategory: vi.fn(),
  markSoldOut: vi.fn(),
}));
vi.mock("./photoUpload", () => ({ uploadPhotos: vi.fn() }));
const push = vi.hoisted(() => vi.fn());
const replace = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace }),
}));

const row = (code: string, over: Partial<AdminProductRow> = {}) => ({
  code,
  name: `Producto ${code}`,
  categoryId: "c-biromes" as string | null,
  price: 1000,
  salePrice: null,
  soldOut: false,
  forReview: false,
  isNew: false,
  onSale: false,
  photoUrls: ["/a.jpg"],
  ...over,
});
const rows = [
  row("A1"),
  row("B2", { soldOut: true }),
  row("C3", { photoUrls: [] }),
];
const categories = [
  { id: "c-escritura", name: "Escritura", parent: null },
  { id: "c-biromes", name: "Biromes", parent: "Escritura" },
];
const query: CatalogQuery = {
  unlisted: false,
  page: 1,
  pageSize: 5,
  preferredPageSize: 5,
};
const hrefs = Object.fromEntries(
  rows.map((r) => [r.code, `/admin/catalogo?producto=${r.code}`]),
);

function renderTable(readOnly = false) {
  return render(
    <CatalogLoadingProvider>
      <>
        <ResultToaster />
        <ProductTable
          query={query}
          rows={rows}
          hrefs={hrefs}
          readOnly={readOnly}
          categories={categories}
          filterCategories={[]}
        />
      </>
    </CatalogLoadingProvider>,
  );
}

const sold = (code: string) =>
  screen.getByRole("switch", { name: `Agotado ${code}` });

// jsdom does not implement modal dialogs: the stubs set and remove the open attribute and fire the close event.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
});

beforeEach(() => {
  push.mockReset();
  vi.mocked(uploadPhotos).mockReset();
  vi.mocked(setSoldOut).mockReset();
  vi.mocked(assignCategory).mockReset();
  vi.mocked(markSoldOut).mockReset();
});

test("each row has its switch, the current state and a link to its panel", () => {
  renderTable();

  expect(sold("A1").getAttribute("aria-checked")).toBe("false");
  expect(sold("B2").getAttribute("aria-checked")).toBe("true");
  expect(
    screen.getByRole("link", { name: /Producto A1/ }).getAttribute("href"),
  ).toBe("/admin/catalogo?producto=A1");
  screen.getByText("Sin foto");
});

test("the switch flips at once and the server is asked", async () => {
  let finish: (value: { ok: boolean; message: string }) => void = () => {};
  vi.mocked(setSoldOut).mockReturnValue(
    new Promise((resolve) => (finish = resolve)),
  );
  renderTable();

  fireEvent.click(sold("A1"));

  expect(setSoldOut).toHaveBeenCalledWith("A1", true);
  expect(sold("A1").getAttribute("aria-checked")).toBe("true");
  await act(async () =>
    finish({ ok: true, message: "Marcamos el producto como agotado." }),
  );
  // A saved change is silent.
  expect(screen.queryByText("Marcamos el producto como agotado.")).toBeNull();
});

test("when the server says no, the switch goes back and a notice says why", async () => {
  vi.mocked(setSoldOut).mockResolvedValue({
    ok: false,
    message: "No pudimos guardar los cambios.",
  });
  renderTable();

  await act(async () => fireEvent.click(sold("A1")));

  expect(sold("A1").getAttribute("aria-checked")).toBe("false");
  screen.getByText("No pudimos guardar los cambios.");
});

test("the products the management system does not list are read only", () => {
  renderTable(true);

  expect(screen.queryByRole("switch")).toBeNull();
  expect(screen.queryByRole("checkbox")).toBeNull();
  expect(screen.queryByRole("link", { name: /Producto A1/ })).toBeNull();
});

const tick = (code: string) =>
  fireEvent.click(
    screen.getByRole("checkbox", { name: `Seleccionar ${code}` }),
  );
const selectAll = () =>
  screen.getByRole("checkbox", {
    name: "Seleccionar los productos de la página",
  }) as HTMLInputElement;
const bar = () => screen.queryByRole("region", { name: /Acciones/ });

test("the selection bar shows only while rows are ticked, and counts them", () => {
  renderTable();
  expect(bar()).toBeNull();

  tick("A1");
  screen.getByText("1 seleccionado");
  tick("B2");
  screen.getByText("2 seleccionados");
  expect(
    screen.getByRole("checkbox", { name: "Seleccionar A1" }).closest("tr")
      ?.className,
  ).toContain("bg-celeste");

  fireEvent.click(screen.getByRole("button", { name: "Quitar selección" }));
  expect(bar()).toBeNull();
});

test("the header checkbox ticks the whole page and clears it", () => {
  renderTable();

  fireEvent.click(selectAll());
  screen.getByText("3 seleccionados");
  expect(selectAll().checked).toBe(true);

  tick("B2");
  expect(selectAll().indeterminate).toBe(true);

  fireEvent.click(selectAll());
  expect(selectAll().checked).toBe(true);
  fireEvent.click(selectAll());
  expect(bar()).toBeNull();
});

test("ticking a row does not open its panel", () => {
  renderTable();

  tick("A1");

  expect(push).not.toHaveBeenCalled();
});

test("the selection starts over when the page's view changes", () => {
  const view = (key: string) => (
    <CatalogLoadingProvider>
      <ProductTable
        query={query}
        key={key}
        rows={rows}
        hrefs={hrefs}
        readOnly={false}
        categories={categories}
        filterCategories={[]}
      />
    </CatalogLoadingProvider>
  );
  const { rerender } = render(view("/admin/catalogo"));
  tick("A1");

  rerender(view("/admin/catalogo?pagina=2"));

  expect(bar()).toBeNull();
});

test("Asignar categoría applies the choice to every ticked product and clears the selection", async () => {
  vi.mocked(assignCategory).mockResolvedValue({
    ok: true,
    message: "Asignamos la categoría a 2 productos.",
  });
  renderTable();
  tick("A1");
  tick("C3");

  fireEvent.click(screen.getByRole("button", { name: /Asignar categoría/ }));
  await act(async () =>
    fireEvent.click(screen.getByRole("option", { name: /Biromes/ })),
  );

  expect(assignCategory).toHaveBeenCalledWith(["A1", "C3"], "c-biromes");
  expect(
    screen.queryByText("Asignamos la categoría a 2 productos."),
  ).toBeNull();
  expect(bar()).toBeNull();
});

test("a bulk action shows its result and clears the selection before the server answers", async () => {
  vi.mocked(assignCategory).mockReturnValue(new Promise(() => {}));
  renderTable();
  tick("A1");

  fireEvent.click(screen.getByRole("button", { name: /Asignar categoría/ }));
  await act(async () =>
    fireEvent.click(screen.getByRole("option", { name: /^Escritura/ })),
  );

  expect(bar()).toBeNull();
  const line = screen.getByRole("link", { name: /Producto A1/ }).closest("td");
  expect(line?.textContent).not.toContain("Biromes");
});

test("Marcar agotados sends the ticked codes and shows how many were skipped", async () => {
  const notice =
    "Marcamos como agotados 1 producto. 2 productos con variantes no se marcaron: se marcan desde sus variantes.";
  vi.mocked(markSoldOut).mockResolvedValue({
    ok: true,
    warning: true,
    message: notice,
  });
  renderTable();
  tick("A1");
  tick("B2");
  tick("C3");

  await act(async () =>
    fireEvent.click(screen.getByRole("button", { name: "Marcar agotados" })),
  );

  expect(markSoldOut).toHaveBeenCalledWith(["A1", "B2", "C3"]);
  screen.getByText(notice);
  expect(bar()).toBeNull();
});

test("when a bulk action fails the notice says so and the selection stays", async () => {
  vi.mocked(markSoldOut).mockRejectedValue(new Error("offline"));
  renderTable();
  tick("A1");

  await act(async () =>
    fireEvent.click(screen.getByRole("button", { name: "Marcar agotados" })),
  );

  screen.getByText("No pudimos guardar. Revisá la conexión y probá de nuevo.");
  screen.getByText("1 seleccionado");
});

test("an empty page says so and suggests what to do", () => {
  render(
    <CatalogLoadingProvider>
      <ProductTable
        query={query}
        rows={[]}
        hrefs={{}}
        readOnly={false}
        categories={categories}
        filterCategories={[]}
      />
    </CatalogLoadingProvider>,
  );

  screen.getByText("No hay productos con estos filtros.");
});

test("a click anywhere on a row opens its panel", () => {
  renderTable();

  fireEvent.click(screen.getByText("C3"));

  expect(push).toHaveBeenCalledWith("/admin/catalogo?producto=C3", {
    scroll: false,
  });
});

test("a click on the switch or on the name does not open the panel through the row", async () => {
  vi.mocked(setSoldOut).mockResolvedValue({ ok: true, message: "ok" });
  renderTable();

  await act(async () => fireEvent.click(sold("A1")));
  fireEvent.click(screen.getByRole("link", { name: /Producto A1/ }));

  // Once, by the link itself: the row does not add a second navigation.
  expect(push).toHaveBeenCalledTimes(1);
});

test("the chips sit on the same line as the name", () => {
  render(
    <CatalogLoadingProvider>
      <ProductTable
        query={query}
        rows={[row("A1", { forReview: true, onSale: true })]}
        hrefs={hrefs}
        readOnly={false}
        categories={categories}
        filterCategories={[]}
      />
    </CatalogLoadingProvider>,
  );

  const line = screen.getByRole("link", { name: /Producto A1/ }).parentElement;
  expect(line?.textContent).toContain("Para revisar");
  expect(line?.textContent).toContain("Oferta");
});

test("image files dropped on the photo cell are uploaded to that product", async () => {
  vi.mocked(uploadPhotos).mockResolvedValue({
    ok: true,
    message: "Subimos 1 foto.",
  });
  renderTable();
  const file = new File(["x"], "a.png", { type: "image/png" });

  await act(async () =>
    fireEvent.drop(screen.getByTitle("Soltá fotos acá"), {
      dataTransfer: { files: [file] },
    }),
  );

  expect(uploadPhotos).toHaveBeenCalledWith("C3", [file], 0);
  expect(screen.queryByText("Subimos 1 foto.")).toBeNull();
});

test("the thumbnail opens the product's photos without opening its panel", () => {
  render(
    <CatalogLoadingProvider>
      <ProductTable
        query={query}
        rows={[row("A1", { photoUrls: ["/a.jpg", "/b.jpg"] })]}
        hrefs={hrefs}
        readOnly={false}
        categories={categories}
        filterCategories={[]}
      />
    </CatalogLoadingProvider>,
  );

  fireEvent.click(screen.getByRole("button", { name: "Ver fotos de A1" }));

  screen.getByRole("dialog", { name: "Foto 1 de 2" });
  fireEvent.click(screen.getByRole("button", { name: "Ver foto 2" }));
  screen.getByRole("dialog", { name: "Foto 2 de 2" });
  // The backdrop is the dialog itself.
  fireEvent.click(screen.getByRole("dialog"));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(push).not.toHaveBeenCalled();
});

test("a product without photos has no thumbnail button", () => {
  renderTable();

  expect(screen.getAllByRole("button", { name: /Ver fotos de/ })).toHaveLength(
    2,
  );
  expect(screen.queryByRole("button", { name: "Ver fotos de C3" })).toBeNull();
});

test("a product on sale shows its list price struck through above the sale price", () => {
  render(
    <CatalogLoadingProvider>
      <ProductTable
        query={query}
        rows={[row("S1", { price: 1000, salePrice: 850, onSale: true })]}
        hrefs={{ S1: "/admin/catalogo?producto=S1" }}
        readOnly={false}
        categories={categories}
        filterCategories={[]}
      />
    </CatalogLoadingProvider>,
  );

  const list = screen.getByText(/1\.000/);
  expect(list.className).toContain("line-through");
  screen.getByText(/850/);
});

test("the category column names the category, with its parent for a subcategory, or flags the missing one", () => {
  render(
    <CatalogLoadingProvider>
      <ProductTable
        query={query}
        rows={[
          row("A1"),
          row("B2", { categoryId: "c-escritura" }),
          row("C3", { categoryId: null }),
        ]}
        hrefs={hrefs}
        readOnly={false}
        categories={categories}
        filterCategories={[]}
      />
    </CatalogLoadingProvider>,
  );

  const category = (code: string) =>
    screen.getByText(code).closest("tr")!.querySelectorAll("td")[3].textContent;
  expect(category("A1")).toBe("Escritura › Biromes");
  expect(category("B2")).toBe("Escritura");
  const chip = within(screen.getAllByRole("row")[3]).getByText("Sin categoría");
  expect(chip.className).toContain("bg-warning-bg");
});

test("a product that leaves the list is no longer selected", async () => {
  vi.mocked(markSoldOut).mockResolvedValue({ ok: true, message: "ok" });
  const view = (list: typeof rows) => (
    <CatalogLoadingProvider>
      <ProductTable
        query={query}
        rows={list}
        hrefs={hrefs}
        readOnly={false}
        categories={categories}
        filterCategories={[]}
      />
    </CatalogLoadingProvider>
  );
  const { rerender } = render(view(rows));
  tick("A1");
  tick("B2");
  tick("C3");

  rerender(view(rows.filter((r) => r.code !== "B2")));

  screen.getByText("2 seleccionados");
  expect(selectAll().checked).toBe(true);
  await act(async () =>
    fireEvent.click(screen.getByRole("button", { name: "Marcar agotados" })),
  );
  expect(markSoldOut).toHaveBeenCalledWith(["A1", "C3"]);
});

test("a sortable header goes to the view sorted by it, from the first page, and shows the current sort", () => {
  render(
    <CatalogLoadingProvider>
      <ProductTable
        query={{
          ...query,
          q: "bic",
          page: 3,
          order: { column: "price", descending: false },
        }}
        rows={rows}
        hrefs={hrefs}
        readOnly={false}
        categories={categories}
        filterCategories={[]}
      />
    </CatalogLoadingProvider>,
  );
  const name = screen.getByRole("columnheader", { name: "Producto" });
  const price = screen.getByRole("columnheader", { name: "Precio" });
  expect(price.getAttribute("aria-sort")).toBe("ascending");
  expect(name.getAttribute("aria-sort")).toBe("none");

  fireEvent.click(within(name).getByRole("button", { name: "Producto" }));
  expect(push).toHaveBeenLastCalledWith("/admin/catalogo?q=bic&orden=name", {
    scroll: false,
  });
  fireEvent.click(within(price).getByRole("button", { name: "Precio" }));
  expect(push).toHaveBeenLastCalledWith("/admin/catalogo?q=bic&orden=-price", {
    scroll: false,
  });
});

test("the read only rows have no hover tint or click", () => {
  renderTable(true);

  const row = screen.getAllByRole("row")[1]!;
  expect(row.className).not.toContain("hover:");
  fireEvent.click(row);
  expect(push).not.toHaveBeenCalled();
});

const filterCategories: { slug: string; name: string; depth: 0 | 1 }[] = [
  { slug: "escritura", name: "Escritura", depth: 0 },
  { slug: "biromes", name: "Biromes", depth: 1 },
];

function renderFiltered(over: Partial<CatalogQuery> = {}, readOnly = false) {
  return render(
    <CatalogLoadingProvider>
      <ProductTable
        query={{ ...query, page: 3, ...over }}
        rows={rows}
        hrefs={hrefs}
        readOnly={readOnly}
        categories={categories}
        filterCategories={filterCategories}
      />
    </CatalogLoadingProvider>,
  );
}

const chosen = (column: string, label: string) =>
  within(screen.getByRole("columnheader", { name: column })).getByRole(
    "button",
    { name: new RegExp(`^${label}:`) },
  );

test("the product search applies after a pause, keeps the other filters and starts at page 1", () => {
  vi.useFakeTimers();
  try {
    renderFiltered({ photo: "sin" });
    const search = screen.getByRole("searchbox", {
      name: "Buscar por código o nombre",
    });

    fireEvent.change(search, { target: { value: "bir" } });
    fireEvent.change(search, { target: { value: "birome" } });
    act(() => vi.advanceTimersByTime(200));
    expect(replace).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(150));

    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith("/admin/catalogo?q=birome&foto=sin", {
      scroll: false,
    });
  } finally {
    vi.useRealTimers();
  }
});

test("clearing the product search takes the q out and keeps the rest", () => {
  vi.useFakeTimers();
  try {
    renderFiltered({ q: "birome", sale: "si" });
    const search = screen.getByRole<HTMLInputElement>("searchbox", {
      name: "Buscar por código o nombre",
    });
    expect(search.value).toBe("birome");

    fireEvent.click(screen.getByRole("button", { name: "Borrar la búsqueda" }));
    act(() => vi.advanceTimersByTime(350));

    expect(replace).toHaveBeenCalledWith("/admin/catalogo?oferta=si", {
      scroll: false,
    });
  } finally {
    vi.useRealTimers();
  }
});

test("the category filter lists the products without a category and every category, and applies at once", () => {
  renderFiltered({ q: "birome" });

  expect(chosen("Categoría", "Categoría").textContent).toBe("Todos");
  fireEvent.click(chosen("Categoría", "Categoría"));
  expect(
    screen.getAllByRole("option").map((option) => option.textContent),
  ).toEqual([
    "Sin categoríaocultos en la tienda",
    "Todo Escrituracon subcategorías",
    "Biromesen Escritura",
  ]);
  fireEvent.click(screen.getByRole("option", { name: /Todo Escritura/ }));

  expect(replace).toHaveBeenCalledWith(
    "/admin/catalogo?q=birome&categoria=escritura",
    { scroll: false },
  );
});

test("an active filter shows its choice and a button takes it away, keeping the other filters", () => {
  renderFiltered({ category: "biromes", photo: "sin" });

  expect(chosen("Categoría", "Categoría").textContent).toBe("Biromes");
  expect(chosen("Foto", "Foto").textContent).toBe("Sin foto");
  fireEvent.click(
    screen.getByRole("button", { name: "Quitar el filtro de Categoría" }),
  );

  expect(replace).toHaveBeenCalledWith("/admin/catalogo?foto=sin", {
    scroll: false,
  });
});

test.each([
  ["Foto", /Con foto/, "foto=con"],
  ["Precio", /Sin oferta/, "oferta=no"],
  ["Agotado", /Sí/, "agotado=si"],
])("the %s filter sets its own param", (column, option, param) => {
  renderFiltered({ review: true });

  fireEvent.click(chosen(column, column));
  fireEvent.click(screen.getByRole("option", { name: option }));

  expect(replace).toHaveBeenCalledWith(`/admin/catalogo?${param}&revisar=si`, {
    scroll: false,
  });
});

test("using a filter does not sort the column or open a row", () => {
  renderFiltered();

  fireEvent.click(chosen("Precio", "Precio"));
  fireEvent.click(screen.getByRole("option", { name: /En oferta/ }));

  expect(push).not.toHaveBeenCalled();
  expect(replace).toHaveBeenCalledTimes(1);
});

test("the unlisted view keeps only the product search", () => {
  renderFiltered({ unlisted: true }, true);

  screen.getByRole("searchbox", { name: "Buscar por código o nombre" });
  expect(screen.queryByRole("button", { name: /^Foto:/ })).toBeNull();
  expect(screen.queryByRole("button", { name: /^Categoría:/ })).toBeNull();
  expect(screen.queryByRole("button", { name: /^Agotado:/ })).toBeNull();
});

test("with no rows the filters stay, so the one that emptied the table can be cleared", () => {
  render(
    <CatalogLoadingProvider>
      <ProductTable
        query={{ ...query, soldOut: "si" }}
        rows={[]}
        hrefs={{}}
        readOnly={false}
        categories={categories}
        filterCategories={filterCategories}
      />
    </CatalogLoadingProvider>,
  );

  screen.getByText("No hay productos con estos filtros.");
  fireEvent.click(
    screen.getByRole("button", { name: "Quitar el filtro de Agotado" }),
  );
  expect(replace).toHaveBeenCalledWith("/admin/catalogo", { scroll: false });
});

test("the selection survives a filter being typed but not the view changing", () => {
  const view = (q?: string) => (
    <CatalogLoadingProvider>
      <ProductTable
        query={{ ...query, q }}
        rows={rows}
        hrefs={hrefs}
        readOnly={false}
        categories={categories}
        filterCategories={filterCategories}
      />
    </CatalogLoadingProvider>
  );
  const { rerender } = render(view());
  tick("A1");
  screen.getByText("1 seleccionado");

  rerender(view("bic"));

  expect(screen.queryByText("1 seleccionado")).toBeNull();
});

test("two filters picked in a row both reach the address, even before the first one lands", () => {
  renderFiltered();

  fireEvent.click(chosen("Foto", "Foto"));
  fireEvent.click(screen.getByRole("option", { name: /Sin foto/ }));
  fireEvent.click(chosen("Agotado", "Agotado"));
  fireEvent.click(screen.getByRole("option", { name: /Sí/ }));

  expect(replace).toHaveBeenLastCalledWith(
    "/admin/catalogo?foto=sin&agotado=si",
    { scroll: false },
  );
});

test("a search that lands after a pick keeps the pick", () => {
  vi.useFakeTimers();
  try {
    renderFiltered();
    fireEvent.change(
      screen.getByRole("searchbox", { name: "Buscar por código o nombre" }),
      { target: { value: "bic" } },
    );
    fireEvent.click(chosen("Foto", "Foto"));
    fireEvent.click(screen.getByRole("option", { name: /Con foto/ }));
    act(() => vi.advanceTimersByTime(350));

    expect(replace).toHaveBeenLastCalledWith("/admin/catalogo?q=bic&foto=con", {
      scroll: false,
    });
  } finally {
    vi.useRealTimers();
  }
});

test("a bulk action that fails after the view changed does not tick rows of the old view", async () => {
  let fail: (value: { ok: boolean; message: string }) => void = () => {};
  vi.mocked(markSoldOut).mockReturnValue(
    new Promise((resolve) => (fail = resolve)),
  );
  const view = (q?: string) => (
    <CatalogLoadingProvider>
      <ProductTable
        query={{ ...query, q }}
        rows={rows}
        hrefs={hrefs}
        readOnly={false}
        categories={categories}
        filterCategories={filterCategories}
      />
    </CatalogLoadingProvider>
  );
  const { rerender } = render(view());
  tick("A1");
  fireEvent.click(screen.getByRole("button", { name: "Marcar agotados" }));

  rerender(view("bic"));
  await act(async () => fail({ ok: false, message: "No pudimos guardar." }));

  expect(screen.queryByText(/seleccionado/)).toBeNull();
});

test("a bulk action that fails in the same view ticks its rows again", async () => {
  vi.mocked(markSoldOut).mockResolvedValue({ ok: false, message: "No." });
  renderTable();
  tick("A1");

  await act(async () =>
    fireEvent.click(screen.getByRole("button", { name: "Marcar agotados" })),
  );

  screen.getByText("1 seleccionado");
});
