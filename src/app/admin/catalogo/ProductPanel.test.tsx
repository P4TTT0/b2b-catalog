import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeAll, beforeEach, expect, test, vi } from "vitest";

import { ActionHintProvider } from "@/ui/ActionHint";

import { markReviewed, saveProduct } from "./actions";
import type { AdminProductDetail } from "./adminProducts";
import { discardPhotoFiles, saveProductPhotos } from "./photoActions";
import { uploadPhotos, type UploadProgress } from "./photoUpload";
import { ProductPanel } from "./ProductPanel";
import { saveProductVariants } from "./variantActions";
import { ResultToaster } from "@/ui/ResultToast";

const push = vi.fn();
const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace }) }));
vi.mock("./actions", () => ({ saveProduct: vi.fn(), markReviewed: vi.fn() }));
vi.mock("./photoActions", () => ({
  saveProductPhotos: vi.fn(),
  discardPhotoFiles: vi.fn(async () => {}),
}));
vi.mock("./variantActions", () => ({
  saveProductVariants: vi.fn(async () => ({ ok: true, message: "" })),
}));
vi.mock("./photoUpload", () => ({ uploadPhotos: vi.fn() }));

const product: AdminProductDetail = {
  code: "41210",
  originalName: "BIROME BIC CRISTAL AZ X50",
  displayName: null,
  previousName: null,
  description: null,
  minQuantity: 10,
  step: 10,
  newUntil: null,
  soldOut: false,
  isListed: true,
  rubro: "Escritura",
  subrubro: "Biromes",
  suggestedCategoryId: null,
  categoryId: null,
  price: 21900,
  salePrice: null,
  saleUntil: null,
  images: [],
  variants: [],
};

const categories = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    name: "Escritura",
    parent: null,
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    name: "Biromes",
    parent: "Escritura",
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    name: "Cuadernos",
    parent: null,
  },
];

function renderPanel(
  over: Partial<AdminProductDetail> = {},
  next?: string,
  previous?: string,
) {
  return render(
    <ActionHintProvider>
      <>
        <ResultToaster />
        <ProductPanel
          product={{ ...product, ...over }}
          categories={categories}
          closeHref="/admin/catalogo"
          neighbours={
            next || previous
              ? { previousHref: previous, nextHref: next }
              : undefined
          }
          today="2026-11-18"
        />
      </>
    </ActionHintProvider>,
  );
}

const field = (label: string) =>
  screen.getByLabelText(label) as HTMLInputElement;
const save = () => screen.getByRole("button", { name: /^Guardar$|Guardando/ });
const submit = (name: string) =>
  act(async () => fireEvent.click(screen.getByRole("button", { name })));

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
  replace.mockReset();
  vi.mocked(saveProduct).mockReset();
  vi.mocked(markReviewed).mockReset();
  vi.mocked(saveProductPhotos).mockReset();
  vi.mocked(saveProductPhotos).mockResolvedValue({ ok: true, message: "" });
  vi.mocked(discardPhotoFiles).mockClear();
});

test("it opens as a modal drawer with the code and the shown name", () => {
  renderPanel({ categoryId: "00000000-0000-4000-8000-000000000002" });

  expect(screen.getByRole("dialog").hasAttribute("open")).toBe(true);
  screen.getByText("Código 41210");
  screen.getByRole("heading", { name: "BIROME BIC CRISTAL AZ X50" });
});

test("closing the drawer takes the product out of the URL", () => {
  renderPanel();

  fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));

  expect(replace).toHaveBeenCalledWith("/admin/catalogo", { scroll: false });
});

test("a click on the backdrop closes it, a click inside does not", () => {
  renderPanel();

  fireEvent.click(screen.getByLabelText("Descripción"));
  expect(replace).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("dialog"));
  expect(replace).toHaveBeenCalledWith("/admin/catalogo", { scroll: false });
});

test("what the management system owns is read only, with the original name as the placeholder", () => {
  renderPanel();

  expect(field("Nombre original").disabled).toBe(true);
  expect(field("Nombre original").value).toBe(product.originalName);
  expect(field("Rubro y subrubro").value).toBe("Escritura / Biromes");
  expect(field("Precio de lista").disabled).toBe(true);
  screen.getByRole("button", {
    name: "Nombre original: se cambia en el sistema de gestión",
  });
  expect(field("Nombre en la web").placeholder).toBe(product.originalName);
  expect(
    screen.queryByText("Cambió el nombre en el sistema de gestión"),
  ).toBeNull();
});

test("a product for review shows the old and the new name, and Ya lo revisé clears the mark", async () => {
  vi.mocked(markReviewed).mockResolvedValue({ ok: true, message: "Listo." });
  renderPanel({ previousName: "BIBLIORATO OF LOMO ANCHO" });

  screen.getByText(/Antes: BIBLIORATO OF LOMO ANCHO/);
  await submit("Ya lo revisé");

  expect(markReviewed).toHaveBeenCalledWith("41210");
});

test("Guardar waits for a change and sends the form", async () => {
  vi.mocked(saveProduct).mockResolvedValue({ ok: true, message: "Listo." });
  renderPanel();
  expect(save().hasAttribute("disabled")).toBe(true);

  fireEvent.change(field("Nombre en la web"), {
    target: { value: "Birome Bic Cristal azul" },
  });
  fireEvent.click(screen.getByRole("switch", { name: /Agotado/ }));
  await submit("Guardar");

  const data = vi.mocked(saveProduct).mock.calls[0][0];
  expect(Object.fromEntries(data)).toMatchObject({
    code: "41210",
    displayName: "Birome Bic Cristal azul",
    minQuantity: "10",
    soldOut: "true",
  });
});

test("the field errors show next to their fields without calling the server", async () => {
  renderPanel();

  fireEvent.change(field("Cantidad mínima"), { target: { value: "0" } });
  await submit("Guardar");
  expect(saveProduct).not.toHaveBeenCalled();

  screen.getByText("Ingresá una cantidad entera mayor a 0.");
  expect(field("Cantidad mínima").getAttribute("aria-invalid")).toBe("true");
});

test("Guardar y seguir saves and opens the next product", async () => {
  vi.mocked(saveProduct).mockResolvedValue({ ok: true, message: "Listo." });
  renderPanel({}, "/admin/catalogo?producto=50112");

  fireEvent.change(field("Se vende de a"), { target: { value: "5" } });
  await submit("Guardar y seguir");

  expect(saveProduct).toHaveBeenCalled();
  expect(push).toHaveBeenCalledWith("/admin/catalogo?producto=50112", {
    scroll: false,
  });
});

test("Guardar y seguir moves on at once, without waiting for the save", async () => {
  vi.mocked(saveProduct).mockReturnValue(new Promise(() => {}));
  renderPanel({}, "/admin/catalogo?producto=50112");

  fireEvent.change(field("Se vende de a"), { target: { value: "5" } });
  await submit("Guardar y seguir");

  expect(push).toHaveBeenCalledWith("/admin/catalogo?producto=50112", {
    scroll: false,
  });
});

test("Guardar leaves the form clean and usable while the save is still running", async () => {
  vi.mocked(saveProduct).mockReturnValue(new Promise(() => {}));
  renderPanel({}, "/admin/catalogo?producto=2", "/admin/catalogo?producto=1");

  fireEvent.change(field("Nombre en la web"), { target: { value: "Nuevo" } });
  await submit("Guardar");

  expect(screen.queryByText(/Guardando/)).toBeNull();
  const next = screen.getByRole("button", { name: "Producto siguiente" });
  expect(next.getAttribute("aria-disabled")).toBeNull();
  fireEvent.click(next);
  expect(push).toHaveBeenCalledWith("/admin/catalogo?producto=2", {
    scroll: false,
  });
});

test("a failed Guardar brings the edits back as unsaved and says so", async () => {
  vi.mocked(saveProduct).mockRejectedValue(new Error("offline"));
  renderPanel();

  fireEvent.change(field("Nombre en la web"), { target: { value: "Nuevo" } });
  await submit("Guardar");

  await screen.findByText(
    "No pudimos guardar. Revisá la conexión y probá de nuevo.",
  );
  expect(field("Nombre en la web").value).toBe("Nuevo");
  expect(save().hasAttribute("disabled")).toBe(false);
});

test("when Guardar y seguir fails the notice names the product and its edits are there when it reopens", async () => {
  let fail: (reason: Error) => void = () => {};
  vi.mocked(saveProduct).mockReturnValue(
    new Promise((_, reject) => {
      fail = reject;
    }),
  );
  const view = (code: string) => (
    <ActionHintProvider>
      <>
        <ResultToaster />
        <ProductPanel
          product={{ ...product, code }}
          categories={categories}
          closeHref="/admin/catalogo"
          neighbours={{ nextHref: "/admin/catalogo?producto=70002" }}
          today="2026-11-18"
        />
      </>
    </ActionHintProvider>
  );
  const { rerender } = render(view("70001"));

  fireEvent.change(field("Nombre en la web"), { target: { value: "Perdido" } });
  await submit("Guardar y seguir");
  // The admin is already on the next product when the save fails.
  rerender(view("70002"));
  await act(async () => fail(new Error("offline")));

  await screen.findByText(/No pudimos guardar el producto 70001/);
  rerender(view("70001"));
  expect(field("Nombre en la web").value).toBe("Perdido");
  expect(save().hasAttribute("disabled")).toBe(false);
});

test("Guardar y seguir with no changes only moves on", async () => {
  renderPanel({}, "/admin/catalogo?producto=50112");

  await submit("Guardar y seguir");

  expect(saveProduct).not.toHaveBeenCalled();
  expect(push).toHaveBeenCalledWith("/admin/catalogo?producto=50112", {
    scroll: false,
  });
});

test("the last product of the page has no Guardar y seguir", () => {
  renderPanel();

  expect(screen.queryByRole("button", { name: "Guardar y seguir" })).toBeNull();
});

test("the previous and next buttons move through the products", () => {
  renderPanel({}, "/admin/catalogo?producto=2", "/admin/catalogo?producto=1");

  fireEvent.click(screen.getByRole("button", { name: "Producto anterior" }));
  expect(push).toHaveBeenLastCalledWith("/admin/catalogo?producto=1", {
    scroll: false,
  });
  fireEvent.click(screen.getByRole("button", { name: "Producto siguiente" }));
  expect(push).toHaveBeenLastCalledWith("/admin/catalogo?producto=2", {
    scroll: false,
  });
});

test("at the ends of the list the missing direction is disabled", () => {
  renderPanel({}, "/admin/catalogo?producto=2");

  expect(
    screen
      .getByRole("button", { name: "Producto anterior" })
      .hasAttribute("disabled"),
  ).toBe(true);
  expect(
    screen
      .getByRole("button", { name: "Producto siguiente" })
      .hasAttribute("disabled"),
  ).toBe(false);
});

test("with unsaved changes the product buttons do not move and say why", async () => {
  renderPanel({}, "/admin/catalogo?producto=2", "/admin/catalogo?producto=1");

  fireEvent.change(field("Se vende de a"), { target: { value: "5" } });
  const next = screen.getByRole("button", { name: "Producto siguiente" });
  expect(next.getAttribute("aria-disabled")).toBe("true");
  fireEvent.click(next);
  expect(push).not.toHaveBeenCalled();

  fireEvent.focus(next);
  const tooltip = await screen.findByRole("tooltip");
  expect(tooltip.textContent).toBe("Guardá o descartá los cambios");
});

test("a product without a price row cannot have a sale price", () => {
  renderPanel({ price: null });

  expect(field("Precio de oferta").disabled).toBe(true);
});

// The shortcut buttons that sit below a date field, in the group that holds both.
const shortcuts = (label: string) =>
  within(field(label).closest("div.flex-col")?.parentElement as HTMLElement);

test("the novelty date is editable, fills with 30 days and clears", () => {
  renderPanel();
  const date = field("Novedad hasta");
  const beside = shortcuts("Novedad hasta");

  fireEvent.change(date, { target: { value: "2026-12-01" } });
  expect(date.value).toBe("2026-12-01");

  fireEvent.click(beside.getByRole("button", { name: "30 días" }));
  expect(date.value).toBe("2026-12-18");

  fireEvent.click(beside.getByRole("button", { name: "Quitar" }));
  expect(date.value).toBe("");
});

test("the offer end waits for a sale price, fills with 7 or 30 days and clears", () => {
  renderPanel();
  const date = field("Oferta hasta");
  const beside = shortcuts("Oferta hasta");
  expect(date.disabled).toBe(true);
  expect(beside.getByRole("button", { name: "7 días" })).toHaveProperty(
    "disabled",
    true,
  );

  fireEvent.change(field("Precio de oferta"), { target: { value: "17520" } });
  fireEvent.click(beside.getByRole("button", { name: "7 días" }));
  expect(date.value).toBe("2026-11-25");
  fireEvent.click(beside.getByRole("button", { name: "30 días" }));
  expect(date.value).toBe("2026-12-18");
  fireEvent.click(beside.getByRole("button", { name: "Quitar" }));
  expect(date.value).toBe("");
});

test("clearing and retyping the sale price keeps the offer end", () => {
  renderPanel({ salePrice: 17520, saleUntil: "2026-12-01" });
  expect(field("Oferta hasta").value).toBe("2026-12-01");

  fireEvent.change(field("Precio de oferta"), { target: { value: "" } });
  expect(field("Oferta hasta").disabled).toBe(true);
  fireEvent.change(field("Precio de oferta"), { target: { value: "17000" } });

  expect(field("Oferta hasta").value).toBe("2026-12-01");
});

test("an offer that already ended says so and shows no discount", () => {
  renderPanel({ salePrice: 17520, saleUntil: "2026-11-17" });

  screen.getByText("Venció");
  expect(screen.queryByText("-20 %")).toBeNull();
});

test("the ended notice stays out of the date field, so the date can be read", () => {
  renderPanel({ salePrice: 17520, saleUntil: "2026-11-17" });

  const date = field("Oferta hasta");
  expect(date.value).toBe("2026-11-17");
  expect(date.parentElement?.contains(screen.getByText("Venció"))).toBe(false);
});

test("on a phone the list and sale prices stack, so the sale price input keeps its width", () => {
  renderPanel({ salePrice: 17520 });

  const grid = field("Precio de oferta").closest(".grid") as HTMLElement;
  expect(grid.contains(screen.getByText("Precio de lista"))).toBe(true);
  expect(grid.classList).not.toContain("grid-cols-2");
  expect(grid.classList).toContain("sm:grid-cols-2");
});

test("an offer that ends today still counts", () => {
  renderPanel({ salePrice: 17520, saleUntil: "2026-11-18" });

  expect(screen.queryByText("Venció")).toBeNull();
  screen.getByText("-20 %");
});

test("the offer end goes to the server with the form", async () => {
  vi.mocked(saveProduct).mockResolvedValue({ ok: true, message: "" });
  renderPanel({ salePrice: 17520 });

  fireEvent.change(field("Oferta hasta"), { target: { value: "2026-12-01" } });
  await submit("Guardar");

  const data = vi.mocked(saveProduct).mock.calls[0][0];
  expect(data.get("saleUntil")).toBe("2026-12-01");
});

test("changing the step leaves the minimum as typed and flags the pair", () => {
  renderPanel({ minQuantity: 20, step: 20 });

  fireEvent.change(field("Se vende de a"), { target: { value: "2" } });
  fireEvent.blur(field("Se vende de a"));
  fireEvent.change(field("Se vende de a"), { target: { value: "12" } });
  fireEvent.blur(field("Se vende de a"));

  expect(field("Cantidad mínima").value).toBe("20");
  screen.getByText("La cantidad mínima tiene que ser múltiplo de 12.");
  expect(field("Cantidad mínima").getAttribute("aria-invalid")).toBe("true");
  expect(save().hasAttribute("disabled")).toBe(true);
});

test("no helper text sits under the fields: the hints live in tooltips", async () => {
  renderPanel();

  expect(screen.queryByText(/se muestra el nombre que tiene/)).toBeNull();
  expect(screen.queryByText(/Se vende \d/)).toBeNull();

  fireEvent.focus(
    screen.getByRole("button", { name: "Qué pasa si lo dejás vacío" }),
  );
  const tooltip = await screen.findByRole("tooltip");
  expect(tooltip.textContent).toBe(
    "Si lo dejás vacío, se muestra el nombre que tiene en el sistema de gestión.",
  );
  // Drawn inside the modal dialog, or the top layer would hide it.
  expect(screen.getByRole("dialog").contains(tooltip)).toBe(true);
});

test("a minimum that is not a multiple of the step is flagged as the admin types and blocks saving", () => {
  renderPanel({}, "/admin/catalogo?producto=50112");

  fireEvent.change(field("Cantidad mínima"), { target: { value: "15" } });

  screen.getByText("La cantidad mínima tiene que ser múltiplo de 10.");
  expect(field("Cantidad mínima").getAttribute("aria-invalid")).toBe("true");
  expect(save().hasAttribute("disabled")).toBe(true);
  expect(
    screen
      .getByRole("button", { name: "Guardar y seguir" })
      .hasAttribute("disabled"),
  ).toBe(true);
});

test("a valid sale price shows its discount", () => {
  renderPanel();

  fireEvent.change(field("Precio de oferta"), { target: { value: "17520" } });

  screen.getByText("-20 %");
});

test("a product with variants leaves the sold-out state to them", async () => {
  vi.mocked(saveProduct).mockResolvedValue({ ok: true, message: "" });
  renderPanel({ variants: [{ id: "a", name: "Rojo", soldOut: false }] });

  await screen.findByRole("switch", { name: "Agotado Rojo" });
  expect(screen.queryByRole("switch", { name: "Agotado" })).toBeNull();
});

const picker = () =>
  screen.getByRole("button", { name: /^Categoría/ }) as HTMLButtonElement;

test("a product without a category says so in the header and asks for one", () => {
  renderPanel({ categoryId: null });

  screen.getByText("Sin categoría");
  expect(picker().textContent).toBe("Elegí una categoría");
});

test("a product with a category has no badge and shows its path in the picker", () => {
  renderPanel({ categoryId: "00000000-0000-4000-8000-000000000002" });

  expect(screen.queryByText("Sin categoría")).toBeNull();
  expect(picker().textContent).toBe("Escritura › Biromes");
});

test("the picker filters categories and subcategories, and the choice is saved with the form", async () => {
  vi.mocked(saveProduct).mockResolvedValue({ ok: true, message: "Listo." });
  renderPanel();

  fireEvent.click(picker());
  screen.getByText("en Escritura");
  expect(screen.getAllByText("categoría")).toHaveLength(2);
  fireEvent.change(screen.getByPlaceholderText("Buscar categoría…"), {
    target: { value: "BIROM" },
  });
  expect(screen.getAllByRole("option")).toHaveLength(1);
  fireEvent.click(screen.getByRole("option", { name: /Biromes/ }));

  expect(picker().textContent).toBe("Escritura › Biromes");
  await submit("Guardar");
  expect(
    Object.fromEntries(vi.mocked(saveProduct).mock.calls[0][0]),
  ).toMatchObject({ categoryId: "00000000-0000-4000-8000-000000000002" });
});

test("without a category the suggestion shows, and Usar fills the field", () => {
  renderPanel({ suggestedCategoryId: "00000000-0000-4000-8000-000000000002" });

  const line = screen.getByText(/Sugerida:/);
  expect(line.textContent).toBe("Sugerida: Escritura › Biromes · Usar");
  fireEvent.click(screen.getByRole("button", { name: "Usar" }));

  expect(picker().textContent).toBe("Escritura › Biromes");
  expect(screen.queryByText(/Sugerida:/)).toBeNull();
});

test("no suggestion when there is none, or once the product has a category", () => {
  const { unmount } = renderPanel({ suggestedCategoryId: null });
  expect(screen.queryByText(/Sugerida:/)).toBeNull();
  unmount();

  renderPanel({
    categoryId: "00000000-0000-4000-8000-000000000003",
    suggestedCategoryId: "00000000-0000-4000-8000-000000000002",
  });
  expect(screen.queryByText(/Sugerida:/)).toBeNull();
});

test("Escape inside the open picker closes only the list, not the drawer", async () => {
  renderPanel();
  fireEvent.click(picker());

  // A prevented keydown is what keeps the browser from closing the modal dialog with it.
  const notPrevented = fireEvent.keyDown(
    screen.getByPlaceholderText("Buscar categoría…"),
    { key: "Escape" },
  );

  expect(notPrevented).toBe(false);
  expect(screen.queryByPlaceholderText("Buscar categoría…")).toBeNull();
  expect(screen.getByRole("dialog").hasAttribute("open")).toBe(true);
  expect(replace).not.toHaveBeenCalled();
});

test("the arrows keep working when a save moves the product off the page", () => {
  const view = (neighbours?: { previousHref?: string; nextHref?: string }) => (
    <ActionHintProvider>
      <ProductPanel
        product={product}
        categories={categories}
        closeHref="/admin/catalogo"
        neighbours={neighbours}
        today="2026-11-18"
      />
    </ActionHintProvider>
  );
  const { rerender } = render(
    view({
      previousHref: "/admin/catalogo?producto=1",
      nextHref: "/admin/catalogo?producto=2",
    }),
  );

  // The revalidated page no longer lists the product.
  rerender(view(undefined));

  fireEvent.click(screen.getByRole("button", { name: "Producto anterior" }));
  expect(push).toHaveBeenLastCalledWith("/admin/catalogo?producto=1", {
    scroll: false,
  });
  fireEvent.click(screen.getByRole("button", { name: "Producto siguiente" }));
  expect(push).toHaveBeenLastCalledWith("/admin/catalogo?producto=2", {
    scroll: false,
  });
});

test("the minimum quantity and the step explain themselves in tooltips", async () => {
  renderPanel();

  fireEvent.focus(
    screen.getByRole("button", { name: "Qué es la cantidad mínima" }),
  );
  expect((await screen.findByRole("tooltip")).textContent).toBe(
    "Lo menos que un cliente puede pedir de este producto.",
  );
  fireEvent.blur(
    screen.getByRole("button", { name: "Qué es la cantidad mínima" }),
  );

  fireEvent.focus(
    screen.getByRole("button", { name: "Cómo funciona el paso de venta" }),
  );
  expect((await screen.findByRole("tooltip")).textContent).toBe(
    "El cliente suma o resta de a esta cantidad. Por ejemplo, de a 12 con mínimo 24: 24, 36, 48…",
  );
});

test("two saves in a row that both fail keep the edits as unsaved", async () => {
  const failures: ((reason: Error) => void)[] = [];
  vi.mocked(saveProduct).mockImplementation(
    () =>
      new Promise((_, reject) => {
        failures.push(reject);
      }),
  );
  renderPanel();

  fireEvent.change(field("Nombre en la web"), { target: { value: "Uno" } });
  await submit("Guardar");
  fireEvent.change(field("Nombre en la web"), { target: { value: "Dos" } });
  await submit("Guardar");
  expect(save().hasAttribute("disabled")).toBe(true);

  await act(async () => failures[0](new Error("offline")));
  await act(async () => failures[1](new Error("offline")));

  expect(field("Nombre en la web").value).toBe("Dos");
  expect(save().hasAttribute("disabled")).toBe(false);
});

test("a save that fails after its product was opened again hands the edits to the open form", async () => {
  let fail: (reason: Error) => void = () => {};
  vi.mocked(saveProduct).mockReturnValue(
    new Promise((_, reject) => {
      fail = reject;
    }),
  );
  const view = (code: string) => (
    <ActionHintProvider>
      <ProductPanel
        product={{ ...product, code }}
        categories={categories}
        closeHref="/admin/catalogo"
        neighbours={{ nextHref: "/admin/catalogo?producto=80002" }}
        today="2026-11-18"
      />
    </ActionHintProvider>
  );
  const { rerender } = render(view("80001"));

  fireEvent.change(field("Nombre en la web"), { target: { value: "Vuelve" } });
  await submit("Guardar y seguir");
  rerender(view("80002"));
  rerender(view("80001"));
  expect(field("Nombre en la web").value).toBe("");
  await act(async () => fail(new Error("offline")));

  expect(field("Nombre en la web").value).toBe("Vuelve");
  expect(save().hasAttribute("disabled")).toBe(false);
});

test("a change from the server that lands while a save is running reaches the form when the save is done", async () => {
  let finish: () => void = () => {};
  vi.mocked(saveProduct).mockReturnValue(
    new Promise((resolve) => {
      finish = () => resolve({ ok: true, message: "" });
    }),
  );
  const view = (over: Partial<AdminProductDetail>) => (
    <ActionHintProvider>
      <ProductPanel
        product={{ ...product, ...over }}
        categories={categories}
        closeHref="/admin/catalogo"
        today="2026-11-18"
      />
    </ActionHintProvider>
  );
  const { rerender } = render(view({}));

  fireEvent.change(field("Nombre en la web"), { target: { value: "Nuevo" } });
  await submit("Guardar");
  // The admin flips Agotado in the table; the server has both changes when the page comes back.
  rerender(view({ displayName: "Nuevo", soldOut: true }));
  expect(
    screen
      .getByRole("switch", { name: "Agotado" })
      .getAttribute("aria-checked"),
  ).toBe("false");
  await act(async () => finish());

  expect(
    screen
      .getByRole("switch", { name: "Agotado" })
      .getAttribute("aria-checked"),
  ).toBe("true");
  expect(field("Nombre en la web").value).toBe("Nuevo");
  expect(save().hasAttribute("disabled")).toBe(true);
});

const twoPhotos = {
  images: ["a", "b"].map((id) => ({ id, url: `http://127.0.0.1/${id}.jpg` })),
};

// Picks one file and leaves its upload in the hands of the test.
async function pickPhoto() {
  let progress: UploadProgress | undefined;
  vi.mocked(uploadPhotos).mockImplementation(async (_c, files, _n, follow) => {
    progress = follow;
    follow?.onQueued([{ id: "new", file: files[0] }]);
    return { result: { ok: true, message: "" }, photos: [] };
  });
  URL.createObjectURL = vi.fn(() => "blob:new");
  URL.revokeObjectURL = vi.fn();
  await act(async () =>
    fireEvent.change(document.querySelector('input[type="file"]')!, {
      target: { files: [new File(["x"], "a.png", { type: "image/png" })] },
    }),
  );
  return progress!;
}

test("photo changes wait for Guardar, which saves them together", async () => {
  renderPanel(twoPhotos);
  expect(save().hasAttribute("disabled")).toBe(true);

  await submit("Borrar la foto 1");
  const progress = await pickPhoto();
  // Not until the file is up.
  expect(save().hasAttribute("disabled")).toBe(true);
  await act(async () => progress.onDone("new", "41210/new.jpg"));
  expect(saveProductPhotos).not.toHaveBeenCalled();

  await submit("Guardar");

  expect(saveProductPhotos).toHaveBeenCalledWith(
    "41210",
    [{ id: "b" }, { id: "new", path: "41210/new.jpg" }],
    ["a"],
  );
  expect(saveProduct).not.toHaveBeenCalled();
  expect(save().hasAttribute("disabled")).toBe(true);
});

test("photos that could not be saved are unsaved again", async () => {
  vi.mocked(saveProductPhotos).mockResolvedValue({
    ok: false,
    message: "No pudimos guardar las fotos.",
  });
  renderPanel(twoPhotos);

  await submit("Borrar la foto 1");
  await submit("Guardar");

  await screen.findByText("No pudimos guardar las fotos.");
  expect(save().hasAttribute("disabled")).toBe(false);
  expect(screen.queryByRole("button", { name: "Borrar la foto 2" })).toBeNull();
});

test("closing with unsaved changes asks first, and Seguir editando keeps them", async () => {
  renderPanel(twoPhotos);
  await submit("Borrar la foto 1");

  await submit("Cerrar");
  screen.getByRole("alertdialog", { name: "Tenés cambios sin guardar" });
  expect(replace).not.toHaveBeenCalled();
  await submit("Seguir editando");

  expect(screen.queryByRole("alertdialog")).toBeNull();
  expect(replace).not.toHaveBeenCalled();
  expect(save().hasAttribute("disabled")).toBe(false);
});

test("Descartar cambios closes, saves nothing and removes the files already up", async () => {
  const { unmount } = renderPanel(twoPhotos);
  const progress = await pickPhoto();
  await act(async () => progress.onDone("new", "41210/new.jpg"));

  await submit("Cerrar");
  await submit("Descartar cambios");
  expect(replace).toHaveBeenCalledWith("/admin/catalogo", { scroll: false });
  unmount();

  await vi.waitFor(() =>
    expect(discardPhotoFiles).toHaveBeenCalledWith(["41210/new.jpg"]),
  );
  expect(saveProductPhotos).not.toHaveBeenCalled();
});

test("the browser cannot close the drawer over unsaved changes either", async () => {
  renderPanel();
  fireEvent.change(field("Nombre en la web"), { target: { value: "Otro" } });
  const drawer = screen.getByRole("dialog") as HTMLDialogElement;

  await act(async () => drawer.close());

  expect(drawer.open).toBe(true);
  screen.getByRole("alertdialog");
  expect(replace).not.toHaveBeenCalled();
});

test("the notices show inside the drawer, over it", async () => {
  vi.mocked(markReviewed).mockResolvedValue({ ok: false, message: "Falló." });
  renderPanel({ previousName: "ANTES" });

  await submit("Ya lo revisé");

  const notice = await screen.findByText("Falló.");
  expect(screen.getByRole("dialog").contains(notice)).toBe(true);
});

test("variant changes wait for Guardar and closing asks about them too", async () => {
  renderPanel({
    variants: [
      { id: "a", name: "Rojo", soldOut: false },
      { id: "b", name: "Azul", soldOut: false },
    ],
  });

  await submit("Borrar la variante Rojo");
  expect(saveProductVariants).not.toHaveBeenCalled();
  await submit("Cerrar");
  screen.getByRole("alertdialog", { name: "Tenés cambios sin guardar" });
  await submit("Seguir editando");
  await submit("Guardar");

  expect(saveProductVariants).toHaveBeenCalledWith(
    "41210",
    [{ id: "b", name: "Azul", soldOut: false }],
    ["a"],
  );
  expect(saveProduct).not.toHaveBeenCalled();
});
