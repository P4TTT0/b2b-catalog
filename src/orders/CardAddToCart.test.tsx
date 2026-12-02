import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import type { CartSnapshot } from "./cart";
import { CardAddToCart } from "./CardAddToCart";
import { CartSnapshotProvider } from "./CartSnapshot";

const actions = vi.hoisted(() => ({
  addToCart: vi.fn(),
  setLineQuantity: vi.fn(),
  removeLine: vi.fn(),
}));
vi.mock("./actions", () => actions);

const card = (snapshot: CartSnapshot) => (
  <CartSnapshotProvider snapshot={Promise.resolve(snapshot)}>
    <CardAddToCart
      code="A-100"
      name="Cuaderno tapa dura"
      minQuantity={20}
      step={20}
    />
  </CartSnapshotProvider>
);

// The snapshot is a promise the card reads with use(): render inside an awaited act so React resumes when it settles.
async function show(snapshot: CartSnapshot) {
  let view!: ReturnType<typeof render>;
  await act(async () => {
    view = render(card(snapshot));
  });
  return async (next: CartSnapshot) => {
    await act(async () => view.rerender(card(next)));
  };
}

afterEach(cleanup);

beforeEach(() => {
  vi.clearAllMocks();
  // Reduced motion: no envelope, so the tests do not need the Web Animations API.
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  actions.addToCart.mockResolvedValue({ ok: true });
  actions.setLineQuantity.mockResolvedValue({ ok: true });
  actions.removeLine.mockResolvedValue({ ok: true });
});

test("Agregá adds the minimum quantity and the cart's quantity then shows as the counter", async () => {
  const rerender = await show({});

  fireEvent.click(
    await screen.findByRole("button", {
      name: "Agregá al carrito: Cuaderno tapa dura",
    }),
  );
  await waitFor(() =>
    expect(actions.addToCart).toHaveBeenCalledWith("A-100", [
      { variant: null, quantity: 20 },
    ]),
  );

  // The action revalidates the layout, which brings the new snapshot.
  await rerender({ "A-100": { lineId: "line-1", quantity: 20 } });
  const counter = await screen.findByRole("group", {
    name: "Cantidad de Cuaderno tapa dura en tu pedido",
  });
  expect(counter.textContent).toContain("20 u");
  expect(screen.queryByRole("button", { name: /Agregá/ })).toBeNull();
});

test("the counter shows what the cart holds and moves by one step at once", async () => {
  const rerender = await show({ "A-100": { lineId: "line-1", quantity: 60 } });

  const counter = await screen.findByRole("group");
  expect(counter.textContent).toContain("60 u");

  fireEvent.click(screen.getByRole("button", { name: "Sumar 20" }));
  expect(counter.textContent).toContain("80 u");
  await waitFor(() =>
    expect(actions.setLineQuantity).toHaveBeenLastCalledWith("line-1", 80),
  );
  // The save revalidates the layout, which brings the new snapshot.
  await rerender({ "A-100": { lineId: "line-1", quantity: 80 } });
  expect(counter.textContent).toContain("80 u");
  fireEvent.click(screen.getByRole("button", { name: "Restar 20" }));
  expect(counter.textContent).toContain("60 u");
  await waitFor(() =>
    expect(actions.setLineQuantity).toHaveBeenLastCalledWith("line-1", 60),
  );
});

test("a quantity picked from the counter's list shows at once and is saved", async () => {
  await show({ "A-100": { lineId: "line-1", quantity: 20 } });

  fireEvent.change(
    await screen.findByRole("combobox", { name: "Elegir cantidad" }),
    { target: { value: "200" } },
  );

  expect(screen.getByRole("group").textContent).toContain("200 u");
  await waitFor(() =>
    expect(actions.setLineQuantity).toHaveBeenCalledWith("line-1", 200),
  );
});

test("a burst of taps shows each step and saves only the last quantity", async () => {
  await show({ "A-100": { lineId: "line-1", quantity: 20 } });
  const plus = await screen.findByRole("button", { name: "Sumar 20" });

  fireEvent.click(plus);
  fireEvent.click(plus);
  fireEvent.click(plus);

  expect(screen.getByRole("group").textContent).toContain("80 u");
  expect(actions.setLineQuantity).not.toHaveBeenCalled();
  await waitFor(() => expect(actions.setLineQuantity).toHaveBeenCalledOnce());
  expect(actions.setLineQuantity).toHaveBeenCalledWith("line-1", 80);
});

test("taps while a save is running stay enabled and are saved after it", async () => {
  const { promise, resolve } = Promise.withResolvers<{ ok: true }>();
  actions.setLineQuantity.mockReturnValueOnce(promise);
  await show({ "A-100": { lineId: "line-1", quantity: 40 } });
  const plus = await screen.findByRole("button", { name: "Sumar 20" });

  fireEvent.click(plus);
  await waitFor(() => expect(actions.setLineQuantity).toHaveBeenCalledOnce());
  expect((plus as HTMLButtonElement).disabled).toBe(false);
  fireEvent.click(plus);

  expect(screen.getByRole("group").textContent).toContain("80 u");
  await waitFor(() =>
    expect(actions.setLineQuantity).toHaveBeenLastCalledWith("line-1", 80),
  );
  // Settles the first save so no transition is left pending for the next test.
  await act(async () => resolve({ ok: true }));
});

test("at the minimum the minus becomes a trash that removes the line", async () => {
  const rerender = await show({ "A-100": { lineId: "line-1", quantity: 20 } });

  expect(screen.queryByRole("button", { name: "Restar 20" })).toBeNull();
  fireEvent.click(
    await screen.findByRole("button", { name: "Quitar del pedido" }),
  );
  expect(actions.removeLine).toHaveBeenCalledWith("line-1");

  await rerender({});
  await screen.findByRole("button", { name: /Agregá/ });
  expect(screen.queryByRole("group")).toBeNull();
});

test("a failed change says why below the counter", async () => {
  actions.setLineQuantity.mockResolvedValue({
    ok: false,
    message: "Este producto está agotado.",
  });
  await show({ "A-100": { lineId: "line-1", quantity: 20 } });

  fireEvent.click(await screen.findByRole("button", { name: "Sumar 20" }));

  await screen.findByText("Este producto está agotado.");
  // The counter falls back to what the cart holds. Waited for: the error is set after an await in the transition, so
  // React commits it on its own, a moment before the transition ends and drops the optimistic quantity.
  await waitFor(() =>
    expect(screen.getByRole("group").textContent).toContain("20 u"),
  );
});

test("the counter says its unit to screen readers", async () => {
  await show({ "A-100": { lineId: "line-1", quantity: 40 } });

  expect((await screen.findByRole("group")).textContent).toContain(
    "40 u unidades",
  );
});

test("after adding, the focus moves to the counter's plus", async () => {
  const adding = Promise.withResolvers<{ ok: true }>();
  actions.addToCart.mockReturnValueOnce(adding.promise);
  await show({});

  fireEvent.click(await screen.findByRole("button", { name: /Agregá/ }));

  const plus = await screen.findByRole("button", { name: "Sumar 20" });
  await waitFor(() => expect(document.activeElement).toBe(plus));
  await act(async () => adding.resolve({ ok: true }));
});

test("removing turns the counter back into Agregá at once, with the focus on it", async () => {
  const removal = Promise.withResolvers<{ ok: true }>();
  actions.removeLine.mockReturnValueOnce(removal.promise);
  const rerender = await show({ "A-100": { lineId: "line-1", quantity: 20 } });

  fireEvent.click(
    await screen.findByRole("button", { name: "Quitar del pedido" }),
  );

  const addButton = await screen.findByRole("button", { name: /Agregá/ });
  expect(screen.queryByRole("group")).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(addButton));
  await act(async () => removal.resolve({ ok: true }));
  await rerender({});
});

test("a failed removal brings the counter back and says why", async () => {
  actions.removeLine.mockResolvedValue({ ok: false, message: "Sin suerte." });
  await show({ "A-100": { lineId: "line-1", quantity: 20 } });

  fireEvent.click(
    await screen.findByRole("button", { name: "Quitar del pedido" }),
  );

  await screen.findByText("Sin suerte.");
  await waitFor(() =>
    expect(screen.getByRole("group").textContent).toContain("20 u"),
  );
});

test("a snapshot refresh the card did not cause leaves the focus alone", async () => {
  const rerender = await show({});

  await rerender({ "A-100": { lineId: "line-1", quantity: 20 } });

  expect(document.activeElement).toBe(document.body);
});

test("a double tap on Agregá adds the product once: the counter replaces it before the cart answers", async () => {
  const adding = Promise.withResolvers<{ ok: true }>();
  actions.addToCart.mockReturnValueOnce(adding.promise);
  await show({});
  const add = await screen.findByRole("button", { name: /Agregá/ });

  fireEvent.click(add);
  expect(screen.queryByRole("button", { name: /Agregá/ })).toBeNull();
  expect(screen.getByRole("group").textContent).toContain("20 u");
  fireEvent.click(add);

  expect(actions.addToCart).toHaveBeenCalledOnce();
  await act(async () => adding.resolve({ ok: true }));
});

test("a failed removal puts the focus back on the counter", async () => {
  actions.removeLine.mockResolvedValue({ ok: false, message: "Sin suerte." });
  await show({ "A-100": { lineId: "line-1", quantity: 20 } });

  fireEvent.click(
    await screen.findByRole("button", { name: "Quitar del pedido" }),
  );

  await screen.findByText("Sin suerte.");
  const plus = await screen.findByRole("button", { name: "Sumar 20" });
  await waitFor(() => expect(document.activeElement).toBe(plus));
});
