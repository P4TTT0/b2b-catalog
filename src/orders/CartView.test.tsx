import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

import type { CartLine } from "./cart";
import { CartView } from "./CartView";

const actions = vi.hoisted(() => ({
  clearCart: vi.fn(),
  removeLine: vi.fn(),
  setLineQuantity: vi.fn(),
  sendOrder: vi.fn(),
}));
vi.mock("./actions", () => actions);
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const line = (overrides: Partial<CartLine> = {}): CartLine => ({
  id: "line-1",
  code: "A-100",
  name: "Cuaderno tapa dura",
  href: "/productos/a-100",
  categoryIcon: "notebook",
  quantity: 12,
  minQuantity: 6,
  step: 6,
  unitPrice: 550,
  soldOut: false,
  ...overrides,
});

const text = (element: Element) =>
  (element.textContent ?? "").replace(/\s/g, " ");

beforeEach(() => {
  vi.clearAllMocks();
  actions.clearCart.mockResolvedValue({ ok: true });
  actions.removeLine.mockResolvedValue({ ok: true });
  actions.setLineQuantity.mockResolvedValue({ ok: true });
  actions.sendOrder.mockResolvedValue({ ok: true, href: "/pedidos/abc" });
});

test("a line shows its name, variant, unit price and subtotal, but not its code", () => {
  const { container } = render(
    <CartView minOrderNet={130_000} lines={[line({ variant: "Rojo" })]} />,
  );

  const item = screen.getByRole("listitem");
  expect(
    screen
      .getByRole("link", { name: "Cuaderno tapa dura" })
      .getAttribute("href"),
  ).toBe("/productos/a-100");
  expect(text(item)).toContain("Rojo");
  expect(text(item)).toContain("$ 550,00 c/u");
  expect(text(item)).toContain("$ 6.600,00");
  expect(text(container)).not.toContain("A-100");
  screen.getByText("1 producto");
});

test("the summary shows the total with IVA and what is missing for the minimum", () => {
  render(<CartView minOrderNet={130_000} lines={[line()]} />);

  const summary = screen.getByRole("complementary", {
    name: "Resumen del pedido",
  });
  expect(text(summary)).toContain("Total con IVA$ 7.986,00");
  expect(text(summary)).toContain("Subtotal sin IVA$ 6.600,00");
  expect(text(summary)).toContain("IVA 21%$ 1.386,00");
  expect(text(summary)).toContain(
    "Te faltan $ 123.400,00 + IVA para el mínimo.",
  );
});

test("below lg the total row toggles the subtotal and IVA rows", () => {
  render(<CartView minOrderNet={130_000} lines={[line()]} />);

  const toggle = screen.getByRole("button", { name: /Total con IVA/ });
  const details = document.getElementById(
    toggle.getAttribute("aria-controls")!,
  )!;
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  expect(details.className).toContain("max-lg:invisible");
  fireEvent.click(toggle);
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  expect(details.className).not.toContain("max-lg:invisible");
  expect(
    document.getElementById(toggle.getAttribute("aria-controls")!),
  ).not.toBeNull();
});

test("the summary says so once the order reaches the minimum", () => {
  render(
    <CartView
      minOrderNet={130_000}
      lines={[line({ unitPrice: 10_000, quantity: 14 })]}
    />,
  );

  screen.getByText("Llegaste al pedido mínimo.");
  expect(screen.queryByText(/Te faltan/)).toBeNull();
});

test("the minimum is the one the admin set", () => {
  // The line is worth 6.600 net: it reaches a 6.000 minimum and lacks 3.400 of a 10.000 one.
  const { unmount } = render(<CartView minOrderNet={6_000} lines={[line()]} />);
  screen.getByText("Llegaste al pedido mínimo.");
  unmount();

  render(<CartView minOrderNet={10_000} lines={[line()]} />);
  expect(text(screen.getByText(/Te faltan/))).toContain("$ 3.400,00");
});

test("a client without a minimum can send at once and sees no minimum", () => {
  render(<CartView minOrderNet={0} lines={[line()]} />);

  expect(screen.queryByText(/pedido mínimo/)).toBeNull();
  expect(screen.queryByRole("progressbar")).toBeNull();
  expect(
    (screen.getByRole("button", { name: /Enviar pedido/ }) as HTMLButtonElement)
      .disabled,
  ).toBe(false);
});

test("Vaciar empties the order once confirmed", async () => {
  render(<CartView minOrderNet={130_000} lines={[line()]} />);

  fireEvent.click(screen.getByRole("button", { name: "Vaciar" }));
  screen.getByRole("dialog", { name: /¿Vaciamos tu pedido?/ });
  expect(actions.clearCart).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Sí, vaciar" }));

  await waitFor(() => expect(actions.clearCart).toHaveBeenCalled());
});

test("emptying the order moves the focus to the title", async () => {
  render(<CartView minOrderNet={130_000} lines={[line()]} />);

  fireEvent.click(screen.getByRole("button", { name: "Vaciar" }));
  fireEvent.click(screen.getByRole("button", { name: "Sí, vaciar" }));

  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { name: "Tu pedido" }),
    ),
  );
});

test("cancelling Vaciar keeps the order", () => {
  render(<CartView minOrderNet={130_000} lines={[line()]} />);

  fireEvent.click(screen.getByRole("button", { name: "Vaciar" }));
  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));

  expect(screen.queryByRole("dialog")).toBeNull();
  expect(actions.clearCart).not.toHaveBeenCalled();
});

test("a sold out line can shrink but not grow", () => {
  render(<CartView minOrderNet={130_000} lines={[line({ soldOut: true })]} />);

  screen.getByText("Se agotó: quitalo o esperá a que vuelva.");
  expect(
    (screen.getByRole("button", { name: "Sumar 6" }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
  expect(
    (screen.getByRole("button", { name: "Restar 6" }) as HTMLButtonElement)
      .disabled,
  ).toBe(false);
});

test("a quantity picked from the list shows at once and is saved", async () => {
  render(<CartView minOrderNet={130_000} lines={[line()]} />);

  fireEvent.change(screen.getByRole("combobox", { name: "Elegir cantidad" }), {
    target: { value: "60" },
  });

  expect(text(screen.getByRole("listitem"))).toContain("$ 33.000,00");
  await waitFor(() =>
    expect(actions.setLineQuantity).toHaveBeenCalledWith("line-1", 60),
  );
});

test("a sold out line lists no quantity above the one it holds", () => {
  render(<CartView minOrderNet={130_000} lines={[line({ soldOut: true })]} />);

  expect(
    screen.getAllByRole("option").map((option) => option.textContent),
  ).toEqual(["6", "12"]);
});

test("removing a line moves the focus to the next line's trash", async () => {
  render(
    <CartView
      minOrderNet={130_000}
      lines={[line(), line({ id: "line-2", name: "Lapicera azul" })]}
    />,
  );

  fireEvent.click(
    screen.getByRole("button", { name: "Quitar Cuaderno tapa dura" }),
  );

  await waitFor(() =>
    expect(actions.removeLine).toHaveBeenCalledWith("line-1"),
  );
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Quitar Lapicera azul" }),
    ),
  );
});

test("removing the last line moves the focus to the title", async () => {
  render(<CartView minOrderNet={130_000} lines={[line()]} />);

  fireEvent.click(
    screen.getByRole("button", { name: "Quitar Cuaderno tapa dura" }),
  );

  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { name: "Tu pedido" }),
    ),
  );
});

test("Enviar pedido waits for the minimum and for no sold-out lines", () => {
  const { rerender } = render(
    <CartView minOrderNet={130_000} lines={[line()]} />,
  );
  const send = () => screen.getByRole("button", { name: /Enviar pedido/ });
  expect(send()).toHaveProperty("disabled", true);

  rerender(
    <CartView minOrderNet={130_000} lines={[line({ quantity: 300 })]} />,
  );
  expect(send()).toHaveProperty("disabled", false);

  rerender(
    <CartView
      minOrderNet={130_000}
      lines={[line({ quantity: 300 }), line({ id: "line-2", soldOut: true })]}
    />,
  );
  expect(send()).toHaveProperty("disabled", true);
  screen.getByText("Quitá los productos agotados para enviar tu pedido.");
});

test("Enviar pedido sends the order and goes to it, or says why it could not", async () => {
  render(<CartView minOrderNet={130_000} lines={[line({ quantity: 300 })]} />);
  fireEvent.click(screen.getByRole("button", { name: /Enviar pedido/ }));
  await waitFor(() => expect(router.push).toHaveBeenCalledWith("/pedidos/abc"));

  actions.sendOrder.mockResolvedValue({ ok: false, message: "Sin suerte." });
  fireEvent.click(screen.getByRole("button", { name: /Enviar pedido/ }));
  await screen.findByText("Sin suerte.");
});

test("Aclaraciones is optional, stops at 500 characters and travels with the order", async () => {
  render(<CartView minOrderNet={0} lines={[line({ quantity: 300 })]} />);
  const field = screen.getByLabelText(/Aclaraciones/);
  expect(field.getAttribute("maxlength")).toBe("500");

  fireEvent.click(screen.getByRole("button", { name: /Enviar pedido/ }));
  await waitFor(() => expect(actions.sendOrder).toHaveBeenCalledWith(""));

  fireEvent.change(field, { target: { value: "Si no hay azul, mandar rojo" } });
  fireEvent.click(screen.getByRole("button", { name: /Enviar pedido/ }));
  await waitFor(() =>
    expect(actions.sendOrder).toHaveBeenLastCalledWith(
      "Si no hay azul, mandar rojo",
    ),
  );
});

test("Aclaraciones sits in the summary, always in sight", () => {
  render(<CartView minOrderNet={0} lines={[line({ quantity: 300 })]} />);
  expect(
    within(screen.getByRole("complementary")).getByLabelText(/Aclaraciones/),
  ).toBeTruthy();
});

test("a refused order reloads the page, so a minimum the admin just required shows", async () => {
  actions.sendOrder.mockResolvedValue({ ok: false, message: "No llega." });
  render(<CartView minOrderNet={0} lines={[line({ quantity: 300 })]} />);

  fireEvent.click(screen.getByRole("button", { name: /Enviar pedido/ }));

  await screen.findByText("No llega.");
  expect(router.refresh).toHaveBeenCalled();
});

test("rapid taps show every step at once, keep the controls enabled and save each quantity in order", async () => {
  const first = Promise.withResolvers<{ ok: true }>();
  actions.setLineQuantity.mockReturnValueOnce(first.promise);
  render(<CartView minOrderNet={130_000} lines={[line()]} />);
  const plus = screen.getByRole("button", { name: "Sumar 6" });

  fireEvent.click(plus);
  fireEvent.click(plus);
  fireEvent.click(plus);

  const item = screen.getByRole("listitem");
  expect(
    within(screen.getByRole("group")).getByRole("status").textContent,
  ).toBe("30");
  expect(text(item)).toContain("$ 16.500,00");
  expect(text(screen.getByRole("complementary"))).toContain(
    "Subtotal sin IVA$ 16.500,00",
  );
  expect(plus).toHaveProperty("disabled", false);
  expect(
    screen.getByRole("button", { name: "Quitar Cuaderno tapa dura" }),
  ).toHaveProperty("disabled", false);
  expect(
    actions.setLineQuantity.mock.calls.map(([, quantity]) => quantity),
  ).toEqual([18, 24, 30]);
  await act(async () => first.resolve({ ok: true }));
});

test("a failed quantity change puts the saved quantity back and says why", async () => {
  actions.setLineQuantity.mockResolvedValue({
    ok: false,
    message: "Este producto está agotado.",
  });
  render(<CartView minOrderNet={130_000} lines={[line()]} />);

  fireEvent.click(screen.getByRole("button", { name: "Sumar 6" }));

  await screen.findByText("Este producto está agotado.");
  await waitFor(() =>
    expect(
      within(screen.getByRole("group")).getByRole("status").textContent,
    ).toBe("12"),
  );
  expect(text(screen.getByRole("listitem"))).toContain("$ 6.600,00");
});

test("a line leaves the order before the server confirms, and returns if it could not be removed", async () => {
  const removal = Promise.withResolvers<{ ok: boolean; message?: string }>();
  actions.removeLine.mockReturnValueOnce(removal.promise);
  render(<CartView minOrderNet={130_000} lines={[line()]} />);

  fireEvent.click(
    screen.getByRole("button", { name: "Quitar Cuaderno tapa dura" }),
  );

  screen.getByText("Tu pedido está vacío.");
  await act(async () => removal.resolve({ ok: false, message: "Sin suerte." }));
  await screen.findByText("Sin suerte.");
  await screen.findByRole("link", { name: "Cuaderno tapa dura" });
});

test("emptying the order shows it empty before the server confirms", async () => {
  const clearing = Promise.withResolvers<{ ok: true }>();
  actions.clearCart.mockReturnValueOnce(clearing.promise);
  render(<CartView minOrderNet={130_000} lines={[line()]} />);

  fireEvent.click(screen.getByRole("button", { name: "Vaciar" }));
  fireEvent.click(screen.getByRole("button", { name: "Sí, vaciar" }));

  screen.getByText("Tu pedido está vacío.");
  await act(async () => clearing.resolve({ ok: true }));
});

test("a failure notice stays when the next change is made", async () => {
  actions.setLineQuantity.mockResolvedValueOnce({
    ok: false,
    message: "Este producto está agotado.",
  });
  const second = Promise.withResolvers<{ ok: true }>();
  actions.setLineQuantity.mockReturnValueOnce(second.promise);
  render(<CartView minOrderNet={130_000} lines={[line()]} />);

  fireEvent.click(screen.getByRole("button", { name: "Sumar 6" }));
  await screen.findByText("Este producto está agotado.");
  fireEvent.click(screen.getByRole("button", { name: "Sumar 6" }));

  screen.getByText("Este producto está agotado.");
  await act(async () => second.resolve({ ok: true }));
  await waitFor(() => expect(screen.queryByText(/agotado\./)).toBeNull());
});
