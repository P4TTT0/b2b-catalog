import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import type { CartSnapshot } from "@/orders/cart";
import { cartLineKey } from "@/orders/cartLineKey";
import { CartSnapshotProvider } from "@/orders/CartSnapshot";

import { PurchaseForm } from "./PurchaseForm";
import type { ProductDetail } from "./products";

const actions = vi.hoisted(() => ({ addToCart: vi.fn() }));
vi.mock("@/orders/actions", () => actions);

const product: ProductDetail = {
  code: "00850",
  name: "Carpeta N°3 con anillos",
  href: "/productos/00850",
  category: { slug: "escolar", name: "Escolar", icon: "tag", accent: "sky" },
  minQuantity: 6,
  step: 6,
  imageUrls: [],
  variants: [
    { name: "Rojo", soldOut: false },
    { name: "Azul", soldOut: false },
  ],
  hasVariants: true,
};

// The snapshot is a promise the form reads with use(): render inside an awaited act so React resumes when it settles.
async function show(item: ProductDetail, snapshot: CartSnapshot = {}) {
  await act(async () => {
    render(
      <CartSnapshotProvider snapshot={Promise.resolve(snapshot)}>
        <PurchaseForm product={item} price={3600} />
      </CartSnapshotProvider>,
    );
  });
}

const stepper = (variant: string) =>
  within(screen.getByRole("group", { name: `Cantidad de ${variant}` }));
const quantity = (variant: string) =>
  stepper(variant).getByRole("status").textContent;
const add = () =>
  fireEvent.click(
    screen.getByRole("button", {
      name: "Agregá al carrito: Carpeta N°3 con anillos",
    }),
  );

afterEach(cleanup);

beforeEach(() => {
  vi.clearAllMocks();
  // Reduced motion: no envelope, so the tests do not need the Web Animations API.
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  actions.addToCart.mockResolvedValue({ ok: true });
});

test("only the variants with a quantity are sent", async () => {
  await show(product);
  fireEvent.click(stepper("Azul").getByRole("button", { name: "Sumar 6" }));
  fireEvent.click(stepper("Rojo").getByRole("button", { name: "Restar 6" }));

  add();

  await waitFor(() =>
    expect(actions.addToCart).toHaveBeenCalledWith("00850", [
      { variant: "Azul", quantity: 6 },
    ]),
  );
});

test("a summary counts the variants and units picked, which a long list can scroll out of view", async () => {
  await show(product);
  screen.getByText("1 elegido · 6 u.");

  fireEvent.click(stepper("Azul").getByRole("button", { name: "Sumar 6" }));
  screen.getByText("2 elegidos · 12 u.");

  fireEvent.click(stepper("Rojo").getByRole("button", { name: "Restar 6" }));
  fireEvent.click(stepper("Azul").getByRole("button", { name: "Restar 6" }));
  expect(screen.queryByText(/elegid/)).toBeNull();
});

test("a variant's quantity can be picked from its list, which offers leaving it out", async () => {
  await show(product);
  const list = stepper("Azul").getByRole("combobox", {
    name: "Elegir cantidad",
  });

  expect(
    within(list)
      .getAllByRole("option")
      .slice(0, 3)
      .map((option) => option.textContent),
  ).toEqual(["0", "6", "12"]);
  fireEvent.change(list, { target: { value: "30" } });

  expect(quantity("Azul")).toBe("30");
});

test("after a successful add the quantities go back to where they started", async () => {
  await show(product);
  fireEvent.click(stepper("Azul").getByRole("button", { name: "Sumar 6" }));
  fireEvent.click(stepper("Rojo").getByRole("button", { name: "Sumar 6" }));

  add();

  await waitFor(() =>
    expect(actions.addToCart).toHaveBeenCalledWith("00850", [
      { variant: "Rojo", quantity: 12 },
      { variant: "Azul", quantity: 6 },
    ]),
  );
  await waitFor(() => expect(quantity("Rojo")).toBe("6"));
  expect(quantity("Azul")).toBe("0");
});

test("after a failed add the quantities stay, so the client can retry", async () => {
  actions.addToCart.mockResolvedValue({ ok: false, message: "Agotado" });
  await show(product);
  fireEvent.click(stepper("Azul").getByRole("button", { name: "Sumar 6" }));

  add();

  await screen.findByText("Agotado");
  expect(quantity("Azul")).toBe("6");
});

test("each variant shows how much of it the order already holds", async () => {
  await show(product, {
    [cartLineKey("00850", "Rojo")]: { lineId: "l1", quantity: 18 },
    [cartLineKey("00850", "Azul")]: { lineId: "l2", quantity: 6 },
  });

  const rows = screen.getAllByRole("listitem");
  expect(rows[0].textContent).toContain("18 en tu pedido");
  expect(rows[1].textContent).toContain("6 en tu pedido");
});

test("when the first variant is sold out, the first one in stock starts at the minimum", async () => {
  await show({
    ...product,
    variants: [
      { name: "Rojo", soldOut: true },
      { name: "Azul", soldOut: false },
      { name: "Verde", soldOut: false },
    ],
  });
  add();

  await waitFor(() =>
    expect(actions.addToCart).toHaveBeenCalledWith("00850", [
      { variant: "Azul", quantity: 6 },
    ]),
  );
});

test("a product without variants sends one line without a variant", async () => {
  await show({ ...product, variants: [], hasVariants: false });

  add();

  await waitFor(() =>
    expect(actions.addToCart).toHaveBeenCalledWith("00850", [
      { variant: null, quantity: 6 },
    ]),
  );
});
