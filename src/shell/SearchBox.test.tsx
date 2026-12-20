import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

import { featuredProducts, suggestProducts } from "@/catalog/actions";
import type { Product } from "@/catalog/product";

import { SearchBox } from "./SearchBox";

const router = vi.hoisted(() => ({ push: vi.fn() }));
const url = vi.hoisted(() => ({ path: "/", params: new URLSearchParams() }));

vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => url.path,
  useSearchParams: () => url.params,
}));
vi.mock("@/catalog/actions", () => ({
  suggestProducts: vi.fn(),
  featuredProducts: vi.fn(),
}));

const product = (code: string, price?: number): Product => ({
  code,
  name: `Cuaderno ${code}`,
  href: `/productos/${code.toLowerCase()}`,
  category: {
    slug: "cuadernos",
    name: "Cuadernos",
    icon: "tag",
    accent: "sky",
  },
  minQuantity: 1,
  step: 1,
  price,
});

beforeEach(() => {
  localStorage.clear();
  url.path = "/";
  url.params = new URLSearchParams();
  router.push.mockReset();
  vi.mocked(suggestProducts)
    .mockReset()
    .mockResolvedValue([
      product("CU-1"),
      { ...product("CU-2", 1500), discountPercent: 10 },
    ]);
  vi.mocked(featuredProducts)
    .mockReset()
    .mockResolvedValue([product("OF-1"), product("OF-2")]);
});
const featured = () =>
  within(screen.getByRole("listbox", { name: "Podría interesarte" }));

const field = () => screen.getByRole("combobox", { name: "Buscar productos" });
const recentList = () =>
  within(screen.getByRole("listbox", { name: "Búsquedas recientes" }));

const open = async () => {
  render(<SearchBox />);
  fireEvent.focus(field());
  await screen.findByRole("listbox", { name: "Podría interesarte" });
};

const type = async (text: string) => {
  fireEvent.change(field(), { target: { value: text } });
  await screen.findByRole("listbox", { name: "Productos" });
};

test("focusing the field opens the panel with the recent searches", async () => {
  localStorage.setItem("recent-searches", JSON.stringify(["lapices", "cinta"]));
  await open();

  expect(field().getAttribute("aria-expanded")).toBe("true");
  expect(
    recentList()
      .getAllByRole("option")
      .map((option) => option.getAttribute("href")),
  ).toEqual(["/categorias?q=lapices", "/categorias?q=cinta"]);

  fireEvent.keyDown(field(), { key: "Escape" });
  expect(field().getAttribute("aria-expanded")).toBe("false");
});

test("leaving the field closes the panel, but a press inside the panel keeps the focus in it", async () => {
  await open();

  const press = new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true,
  });
  screen
    .getByRole("heading", { name: "Podría interesarte" })
    .dispatchEvent(press);
  expect(press.defaultPrevented).toBe(true);

  fireEvent.blur(field());
  expect(field().getAttribute("aria-expanded")).toBe("false");
});

test("Cancelar empties the field and closes the panel", async () => {
  await open();
  fireEvent.change(field(), { target: { value: "cuad" } });

  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  fireEvent.blur(field());
  expect(field()).toHaveProperty("value", "");
  expect(field().getAttribute("aria-expanded")).toBe("false");
  expect(screen.queryByRole("button", { name: "Cancelar" })).toBeNull();
});

test("the focus can move into the panel, and Escape from there closes it and returns to the field", async () => {
  await open();
  const card = featured().getAllByRole("option")[0];

  fireEvent.blur(field(), { relatedTarget: card });
  card.focus();
  expect(field().getAttribute("aria-expanded")).toBe("true");

  fireEvent.keyDown(card, { key: "Escape" });
  expect(field().getAttribute("aria-expanded")).toBe("false");
  expect(document.activeElement).toBe(field());
});

test("only while the field is empty, it suggests a few products, which the arrows reach", async () => {
  await open();
  const suggested = featured().getAllByRole("option");
  expect(suggested.map((option) => option.getAttribute("href"))).toEqual([
    "/productos/of-1",
    "/productos/of-2",
  ]);
  fireEvent.keyDown(field(), { key: "ArrowDown" });
  expect(field().getAttribute("aria-activedescendant")).toBe(suggested[0].id);

  fireEvent.change(field(), { target: { value: "cuad" } });
  await screen.findByRole("listbox", { name: "Productos" });
  expect(
    screen.queryByRole("listbox", { name: "Podría interesarte" }),
  ).toBeNull();

  vi.mocked(suggestProducts).mockResolvedValue([]);
  fireEvent.change(field(), { target: { value: "zzz" } });
  await screen.findByText("No encontramos productos para “zzz”.");
  expect(
    screen.queryByRole("listbox", { name: "Podría interesarte" }),
  ).toBeNull();

  fireEvent.change(field(), { target: { value: "" } });
  expect(featured().getAllByRole("option")).toHaveLength(2);
  expect(featuredProducts).toHaveBeenCalledTimes(1);
});

test("typing suggests products and all the results, with one request", async () => {
  await open();
  fireEvent.change(field(), { target: { value: "cu" } });
  await type("cuad");

  expect(suggestProducts).toHaveBeenCalledTimes(1);
  expect(suggestProducts).toHaveBeenCalledWith("cuad");
  const products = within(screen.getByRole("listbox", { name: "Productos" }));
  expect(products.getAllByRole("option")).toHaveLength(2);
  expect(
    screen
      .getByRole("option", { name: "Ver todos los resultados para “cuad”" })
      .getAttribute("href"),
  ).toBe("/categorias?q=cuad");
});

test("prices show only when the server sends them", async () => {
  await open();
  await type("cuad");

  const [withoutPrice, withPrice] = screen.getAllByRole("option", {
    name: /^Cuaderno CU/,
  });
  expect(withoutPrice.textContent).not.toContain("$");
  expect(withPrice.textContent).toContain("$");
  expect(withPrice.textContent).toContain("10% de descuento");
});

test("the arrows move through the options and Enter opens one, remembering the search", async () => {
  await open();
  await type("cuad");

  fireEvent.keyDown(field(), { key: "ArrowDown" });
  fireEvent.keyDown(field(), { key: "ArrowDown" });
  const second = screen.getByRole("option", { name: /Cuaderno CU-2/ });
  expect(field().getAttribute("aria-activedescendant")).toBe(second.id);
  expect(second.getAttribute("aria-selected")).toBe("true");

  fireEvent.submit(field().closest("form")!);
  expect(router.push).toHaveBeenCalledWith("/productos/cu-2");
  expect(JSON.parse(localStorage.getItem("recent-searches")!)).toEqual([
    "cuad",
  ]);
  expect(field().getAttribute("aria-expanded")).toBe("false");
});

test("a recent search can be removed alone, from the keyboard, or with all the others", async () => {
  localStorage.setItem(
    "recent-searches",
    JSON.stringify(["lapices", "cinta", "goma"]),
  );
  await open();

  fireEvent.click(
    screen.getByRole("button", { name: "Borrar “lapices” del historial" }),
  );
  expect(recentList().getAllByRole("option")).toHaveLength(2);

  fireEvent.keyDown(field(), { key: "ArrowDown" });
  fireEvent.keyDown(field(), { key: "Delete" });
  expect(
    recentList()
      .getAllByRole("option")
      .map((option) => option.textContent),
  ).toEqual(["goma"]);

  fireEvent.click(screen.getByRole("button", { name: "Borrar todo" }));
  expect(screen.queryByRole("listbox", { name: "Búsquedas recientes" })).toBe(
    null,
  );
});

test("when the suggestions fail, the panel says so and still offers all the results", async () => {
  vi.mocked(suggestProducts).mockRejectedValue(new Error("down"));
  await open();
  fireEvent.change(field(), { target: { value: "cuad" } });

  await screen.findByText("No pudimos cargar las sugerencias. Probá de nuevo.");
  screen.getByRole("option", { name: "Ver todos los resultados para “cuad”" });
});

test("products are asked again on every opening, so prices follow the current session", async () => {
  await open();
  fireEvent.blur(field());

  vi.mocked(featuredProducts).mockResolvedValue([product("OF-1", 900)]);
  fireEvent.focus(field());

  await screen.findByText(/900/);
  expect(featuredProducts).toHaveBeenCalledTimes(2);
});

test("Enter without an active option opens the results without reloading the page", async () => {
  await open();
  fireEvent.change(field(), { target: { value: "cuad" } });

  const submit = new Event("submit", { bubbles: true, cancelable: true });
  field().closest("form")!.dispatchEvent(submit);

  expect(submit.defaultPrevented).toBe(true);
  expect(router.push).toHaveBeenCalledWith("/categorias?q=cuad");
  expect(JSON.parse(localStorage.getItem("recent-searches")!)).toEqual([
    "cuad",
  ]);
});

test("a recent search with spaces gets an id without them", async () => {
  localStorage.setItem(
    "recent-searches",
    JSON.stringify(["lapices de colores"]),
  );
  await open();

  expect(recentList().getByRole("option").id).not.toMatch(/\s/);
});

const skeletonRows = () =>
  document.querySelectorAll("[aria-hidden='true'] > .border-divider");

test("while 'Podría interesarte' loads, the panel shows five bones, then the products replace them", async () => {
  let resolve: (found: Product[]) => void = () => {};
  vi.mocked(featuredProducts).mockReturnValue(
    new Promise((done) => (resolve = done)),
  );
  render(<SearchBox />);
  fireEvent.focus(field());

  expect(skeletonRows()).toHaveLength(5);
  expect(screen.queryByRole("option")).toBeNull();

  resolve([product("OF-1")]);
  await screen.findByRole("listbox", { name: "Podría interesarte" });
  expect(skeletonRows()).toHaveLength(0);
});

test("while the suggestions load, the bones show and 'Buscando…' is announced once", async () => {
  let resolve: (found: Product[]) => void = () => {};
  vi.mocked(suggestProducts).mockReturnValue(
    new Promise((done) => (resolve = done)),
  );
  await open();
  fireEvent.change(field(), { target: { value: "cuad" } });

  expect(skeletonRows()).toHaveLength(5);
  expect(screen.getAllByText("Buscando…")).toHaveLength(1);

  resolve([product("CU-1")]);
  await screen.findByRole("listbox", { name: "Productos" });
  expect(skeletonRows()).toHaveLength(0);
});

test("the bones give way to the message when the suggestions fail", async () => {
  vi.mocked(suggestProducts).mockRejectedValue(new Error("down"));
  await open();
  fireEvent.change(field(), { target: { value: "cuad" } });

  await screen.findByText("No pudimos cargar las sugerencias. Probá de nuevo.");
  expect(skeletonRows()).toHaveLength(0);
});

test("the field shows the search in the URL and follows it when the URL changes", () => {
  url.params = new URLSearchParams("q=  cartuchera ");
  const { rerender } = render(<SearchBox />);
  expect(field()).toHaveProperty("value", "cartuchera");

  // The search chip removed: the header stays, the URL loses its search.
  url.params = new URLSearchParams();
  rerender(<SearchBox />);
  expect(field()).toHaveProperty("value", "");

  url.params = new URLSearchParams("q=goma");
  rerender(<SearchBox />);
  expect(field()).toHaveProperty("value", "goma");
});

test("what was typed while a submitted search loads stays when the URL catches up", () => {
  const { rerender } = render(<SearchBox />);
  fireEvent.change(field(), { target: { value: "lápiz  " } });
  fireEvent.submit(field());
  expect(router.push).toHaveBeenCalledWith("/categorias?q=l%C3%A1piz");
  fireEvent.change(field(), { target: { value: "lápiz rojo" } });

  url.params = new URLSearchParams("q=lápiz");
  rerender(<SearchBox />);
  expect(field()).toHaveProperty("value", "lápiz rojo");
});

// Opens a suggested product from the keyboard, as a click would.
const chooseProduct = async (typed: string) => {
  fireEvent.focus(field());
  await type(typed);
  fireEvent.keyDown(field(), { key: "ArrowDown" });
  fireEvent.submit(field().closest("form")!);
  expect(router.push).toHaveBeenLastCalledWith("/productos/cu-1");
};

test("a chosen product leaves the field empty on its page, from the results or from anywhere else", async () => {
  url.path = "/categorias";
  url.params = new URLSearchParams("q=goma");
  const { rerender } = render(<SearchBox />);
  await chooseProduct("cuad");
  url.path = "/productos/cu-1";
  url.params = new URLSearchParams();
  rerender(<SearchBox />);
  expect(field()).toHaveProperty("value", "");

  url.path = "/";
  rerender(<SearchBox />);
  await chooseProduct("cuad");
  url.path = "/productos/cu-1";
  rerender(<SearchBox />);
  expect(field()).toHaveProperty("value", "");
});

test("after a chosen product, a later page with that search shows its search, not what was typed", async () => {
  const { rerender } = render(<SearchBox />);
  await chooseProduct("cuad");
  url.path = "/productos/cu-1";
  rerender(<SearchBox />);

  // Typed but not sent, then the back button reaches a results page of the earlier search.
  fireEvent.change(field(), { target: { value: "goma" } });
  url.path = "/categorias";
  url.params = new URLSearchParams("q=cuad");
  rerender(<SearchBox />);
  expect(field()).toHaveProperty("value", "cuad");
});

test("sending the search already shown waits for nothing, so the next page with that search shows it", () => {
  url.path = "/categorias";
  url.params = new URLSearchParams("q=goma");
  const { rerender } = render(<SearchBox />);
  fireEvent.submit(field());
  expect(router.push).toHaveBeenCalledWith("/categorias?q=goma");

  // Typed but not sent, then a category link that keeps the search.
  fireEvent.change(field(), { target: { value: "cinta" } });
  url.path = "/categorias/escolar";
  rerender(<SearchBox />);
  expect(field()).toHaveProperty("value", "goma");
});

test("a recent search fills the field", async () => {
  localStorage.setItem("recent-searches", JSON.stringify(["cinta"]));
  await open();

  fireEvent.click(recentList().getByRole("option", { name: "cinta" }));
  expect(field()).toHaveProperty("value", "cinta");
});
