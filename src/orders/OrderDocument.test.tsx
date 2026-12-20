import { render, screen } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, expect, test } from "vitest";

import type { Order } from "./order";
import { OrderDocument } from "./OrderDocument";

const order: Order = {
  id: "8f0c1d2e-3a4b-4c5d-8e6f-7a8b9c0d1e2f",
  sentAt: "2026-11-14T18:30:00Z",
  client: {
    businessName: "Sol S.R.L.",
    storeName: "Librería Sol",
    contactName: "Ana Pérez",
    phone: "11 5555 0000",
    taxId: "30712345671",
    address: "Calle 1",
    city: "CABA",
    postalCode: "1425",
  },
  lines: [{ code: "00850", name: "Lápiz negro", quantity: 24, unitPrice: 150 }],
};

const COPY = "Te mandamos una copia del pedido a tu email.";

// Sonner keeps its toasts in module state: one test's toasts would show in the next.
afterEach(() => {
  toast.dismiss();
});

test.each([
  ["ok", true],
  ["sin-copia", false],
] as const)(
  "after sending (%s) a toast confirms the order reached the distributor, mentioning the copy only if it went out",
  async (outcome, mentionsCopy) => {
    window.history.replaceState(
      null,
      "",
      `/pedidos/${order.id}?envio=${outcome}`,
    );
    render(<OrderDocument order={order} outcome={outcome} />);

    await screen.findByText("Listo, le enviamos tu pedido a la distribuidora.");
    expect(screen.queryByText(COPY) !== null).toBe(mentionsCopy);
    // A reload must not confirm it again.
    expect(window.location.search).toBe("");
  },
);

test("a failed email to the distributor warns the client instead", () => {
  render(<OrderDocument order={order} outcome="sin-email" />);

  expect(screen.getByRole("status").textContent).toContain(
    "no pudimos avisarle a la distribuidora",
  );
});

test("opened later, without an outcome, it is just the order", () => {
  render(<OrderDocument order={order} />);

  expect(screen.queryByRole("status")).toBeNull();
  expect(screen.getAllByText("00850")).not.toHaveLength(0);
});

test("shows the totals and links to the order note PDF in a new tab", () => {
  render(<OrderDocument order={order} />);

  // 24 × 150 = 3.600 net; IVA 756; total 4.356.
  // Intl puts a no-break space after "$".
  const header = screen.getByRole("banner").textContent?.replace(/\s/g, " ");
  for (const text of ["$ 3.600,00", "$ 756,00", "$ 4.356,00"]) {
    expect(header).toContain(text);
  }
  const link = screen.getByRole("link", { name: "Imprimí tu nota" });
  expect(link.getAttribute("href")).toBe(`/pedidos/${order.id}/nota.pdf`);
  expect(link.getAttribute("target")).toBe("_blank");
});

test("shows the client's note, and no section without one", () => {
  const { unmount } = render(
    <OrderDocument order={{ ...order, note: "Si no hay azul, mandar rojo" }} />,
  );
  const section = screen.getByRole("region", { name: "Aclaraciones" });
  expect(section.textContent).toContain("Si no hay azul, mandar rojo");
  unmount();

  render(<OrderDocument order={order} />);
  expect(screen.queryByRole("region", { name: "Aclaraciones" })).toBeNull();
});

test("a button goes back to the home page", () => {
  render(<OrderDocument order={order} />);

  expect(
    screen.getByRole("link", { name: "Volver al inicio" }).getAttribute("href"),
  ).toBe("/");
});

test("the client's page keeps the client data to the note", () => {
  render(<OrderDocument order={order} />);

  screen.getByRole("heading", { name: "Tu pedido" });
  expect(screen.queryByRole("region", { name: "Cliente" })).toBeNull();
});

test("the admin sees who sent the order and goes back to the orders", () => {
  render(<OrderDocument order={order} admin />);

  screen.getByRole("heading", { name: "Pedido de Librería Sol" });
  const client = screen.getByRole("region", { name: "Cliente" });
  expect(client.textContent).toContain("Sol S.R.L.");
  expect(client.textContent).toContain("30-71234567-1");
  expect(client.textContent).toContain("Calle 1, CABA (1425)");
  expect(
    screen
      .getByRole("link", { name: "Volver a los pedidos" })
      .getAttribute("href"),
  ).toBe("/admin/pedidos");
});
